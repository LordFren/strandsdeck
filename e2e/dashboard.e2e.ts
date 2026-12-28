import { readFile } from "node:fs/promises";
import { articles, dashboard, expect, FEED, link, test, widget } from "./extension.ts";

test("a new tab shows the starter dashboard", async ({ deck, errors }) => {
  const page = await deck.open();
  await page.goto("chrome://newtab/");
  await expect(page.locator(".widget")).toHaveCount(3);
  await expect(page.getByRole("link", { name: "Wikipedia" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("every kind of widget shows its content", async ({ deck, errors }) => {
  await deck.store({
    dashboard: dashboard([
      widget({ id: "clock", type: "clock" }),
      widget({ id: "search", type: "search", x: 12 }),
      widget({ id: "links", type: "links", y: 5, settings: { links: [link("wiki", "My wiki")] } }),
      widget({ id: "notes", type: "notes", x: 12, y: 5, settings: { text: "# A heading" } }),
      widget({ id: "embed", type: "embed", y: 10, settings: { url: "https://embed.example/" } }),
      widget({ id: "news", type: "news", x: 12, y: 10, settings: { sources: [{ id: "f", url: FEED, title: "Feed" }] } }),
    ]),
    "news-cache": articles(3),
  });
  const page = await deck.open();
  await expect(page.locator('[gs-id="clock"]')).toContainText(/\d:\d\d/);
  await expect(page.locator('[gs-id="search"] input')).toBeVisible();
  await expect(page.getByText("My wiki")).toBeVisible();
  await expect(page.getByRole("heading", { name: "A heading" })).toBeVisible();
  await expect(page.locator('iframe[src="https://embed.example/"]')).toBeVisible();
  await expect(page.locator('[gs-id="news"] li a')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test("the dashboard survives a new tab, and export, reset and import bring it back", async ({ deck }, info) => {
  await deck.store({ dashboard: dashboard([widget({ id: "links", type: "links", settings: { links: [link("wiki", "My wiki")] } })]) });
  const page = await deck.open();
  page.on("dialog", (d) => void d.accept());
  const backup = async () => {
    await page.locator('.rail [data-tip="Settings"]').click();
    await page.getByRole("dialog").getByText("Backup", { exact: true }).filter({ visible: true }).click();
  };

  await backup();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /^Export/ }).click();
  const file = info.outputPath("backup.json");
  await (await download).saveAs(file);
  expect(JSON.parse(await readFile(file, "utf8")).pages[0].widgets[0].settings.links[0].title).toBe("My wiki");

  await page.getByRole("button", { name: /^Reset/ }).click();
  await expect.poll(async () => (await deck.saved()).pages[0]!.widgets.length).toBe(3);

  await page.locator('dialog input[type="file"]').setInputFiles(file);
  await expect.poll(async () => (await deck.saved()).pages[0]!.widgets.length).toBe(1);
  const other = await deck.open();
  await expect(other.getByText("My wiki")).toBeVisible();
});

test("a widget moved by mouse or keyboard stays there", async ({ deck }) => {
  await deck.store({ dashboard: dashboard([widget({ id: "notes", type: "notes", settings: { text: "Move me" } })]) });
  const page = await deck.open();
  const at = async () => {
    const { x, y } = (await deck.saved()).pages[0]!.widgets[0]!;
    return [x, y];
  };
  await page.getByRole("button", { name: "Edit layout" }).click();

  await page.locator('[gs-id="notes"] [role="group"]').focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect.poll(at).toEqual([1, 1]);

  // Settled first: the widget glides to its new place.
  const item = page.locator('[gs-id="notes"]');
  await item.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
  const box = (await item.boundingBox())!;
  const column = box.width / 10;
  const [x, y] = [box.x + 40, box.y + box.height - 40];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 4, y + 4); // picks it up
  await page.mouse.move(x + column * 5, y + 48 * 3, { steps: 12 });
  await page.mouse.up();
  await expect.poll(at).toEqual([6, 4]);

  const other = await deck.open();
  await expect(other.locator('[gs-id="notes"]')).toHaveAttribute("gs-x", "6");
});

test("a dashboard from someone else can't run code or pose as the app", async ({ deck, errors }) => {
  const bad = "javascript:document.documentElement.dataset.hacked=1";
  await deck.store({
    dashboard: {
      ...dashboard([
        widget({ id: "links", type: "links", settings: { links: [link("bad", "Bad link", bad), link("ok", "Good link")] } }),
        widget({
          id: "notes",
          type: "notes",
          x: 12,
          settings: { text: `Safe text <img src=x onerror="${bad.slice(11)}"> [note link](${bad}) <form><button>Log in</button></form>` },
        }),
        widget({ id: "bad-embed", type: "embed", y: 6, settings: { url: bad } }),
        widget({ id: "embed", type: "embed", x: 12, y: 6, settings: { url: "https://embed.example/" } }),
        widget({ id: "search", type: "search", y: 12 }),
      ]),
      search: { engines: [{ id: "evil", name: "Evil", url: `${bad}+"%s"`, shortcut: "" }], defaultEngine: "evil" },
    },
  });
  const page = await deck.open();
  await expect(page.getByText("Safe text")).toBeVisible();
  await expect(page.locator('[gs-id="notes"] :is(form, img[onerror])')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Log in" })).toHaveCount(0);
  await expect(page.locator('[href^="javascript" i], [src^="javascript" i]')).toHaveCount(0);
  await expect(page.locator('[gs-id="bad-embed"] iframe')).toHaveCount(0);

  await page.getByText("Bad link").click();
  await page.getByText("note link").click();
  await page.locator('[gs-id="search"] input').fill("cats");
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).not.toHaveAttribute("data-hacked");
  await expect(page).toHaveURL(/newtab\.html$/);

  const frame = page.locator('[gs-id="embed"] iframe');
  expect(await frame.getAttribute("sandbox")).not.toContain("top-navigation");
  expect(await frame.evaluate((f) => (f as any).credentialless)).toBe(true);
  expect(errors).toEqual([]);
});

test("a dialog stays open when text is selected past its edge or the page beside it is clicked", async ({ deck }) => {
  await deck.store({ dashboard: dashboard([widget({ id: "links", type: "links", title: "Mine", settings: { links: [link("a")] } })]) });
  const page = await deck.open();
  const dialog = page.locator("dialog[open]");
  const open = () => page.locator(".widget-action").click();
  await open();
  const input = dialog.locator("input").first();
  await input.fill("Something I typed");
  const box = (await input.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(30, box.y, { steps: 5 });
  await page.mouse.up();
  await page.mouse.click(30, 450);
  // Longer than the dialog takes to leave.
  await page.waitForTimeout(500);
  await expect(input).toHaveValue("Something I typed");

  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);
  await open();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("the background behind an embedded page follows the theme, or the user's choice", async ({ deck }) => {
  const embed = (id: string, x: number, background?: string) =>
    widget({ id, type: "embed", x, w: 6, frameless: true, settings: { url: "https://embed.example/", background } });
  const context = (await deck.open()).context();
  await context.route("https://embed.example/", (r) => r.fulfill({ contentType: "text/html", body: "<body>" }));
  const reader = await context.newPage();
  for (const mode of ["dark", "light"] as const) {
    const widgets = [embed("theme", 0), embed("clear", 6, "transparent"), embed("own", 12, "#12ab34")];
    const background = { type: "color", value: "#336699", blur: 0, dim: 0 } as const;
    await deck.store({ dashboard: dashboard(widgets, { mode, background }) });
    const page = await deck.open();
    /** The colour really on screen, in the middle of the widget: browsers can paint white behind a frame by themselves. */
    const pixel = async (id: string) => {
      const png = (await page.locator(`[gs-id="${id}"] iframe`).screenshot()).toString("base64");
      return reader.evaluate(async (data) => {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const c = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
        c.drawImage(image, 0, 0);
        return [...c.getImageData(image.width / 2, image.height / 2, 1, 1).data.slice(0, 3)].join();
      }, png);
    };
    const card = await page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--card-rgb")
        .trim()
        .split(/[\s,]+/)
        .join(),
    );
    await expect.poll(() => pixel("theme"), mode).toBe(card);
    await expect.poll(() => pixel("clear"), mode).toBe("51,102,153");
    await expect.poll(() => pixel("own"), mode).toBe("18,171,52");
  }
});

test("the page keeps its height while widgets are rearranged, until Done", async ({ deck }) => {
  const note = (id: string, y: number) => widget({ id, type: "notes", y, settings: { text: id } });
  const tall = widget({ id: "tall", type: "embed", h: 50, settings: { url: "https://embed.example/" } });
  const saved = dashboard([tall, note("first", 50), note("second", 54)]);
  const medium = { tall: { x: 0, y: 8, w: 6, h: 50 }, first: { x: 0, y: 0, w: 6, h: 4 }, second: { x: 0, y: 4, w: 6, h: 4 } };
  Object.assign(saved.pages[0]!, { layouts: { medium } });
  await deck.store({ dashboard: saved });
  const page = await deck.open();
  /** Page height and scroll position. */
  const view = () => page.evaluate(() => [document.documentElement.scrollHeight, Math.round(scrollY)] as const);
  const height = async () => (await view())[0];
  const opened = await height();
  const item = (id: string) => page.locator(`[gs-id="${id}"]`);
  const settled = () => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));

  await page.getByRole("button", { name: "Edit layout" }).click();
  await settled();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const before = await view();
  expect(before[1]).toBeGreaterThan(1000);

  /** Not shorter, and not scrolled. (It may grow a little: a widget is picked up by moving it down a bit.) */
  const steady = async () => {
    const [h, scrolled] = await view();
    expect(h).toBeGreaterThanOrEqual(before[0]);
    expect(scrolled).toBe(before[1]);
  };

  await item("tall")
    .getByRole("button", { name: "Remove" })
    .evaluate((b: HTMLElement) => b.click());
  await expect(item("tall")).toHaveCount(0);
  await settled();
  await steady();

  // The lowest widget, up past the other one.
  const drag = async (id: string, dy: number, during: () => Promise<void>) => {
    const box = (await item(id).boundingBox())!;
    const [x, y] = [box.x + 40, box.y + box.height - 40];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 4, y + 4); // picks it up
    await page.mouse.move(x + 4, y + dy, { steps: 12 });
    await during();
    await page.mouse.up();
    await settled();
  };
  const y = async (id: string) => (await deck.saved()).pages[0]!.widgets.find((w) => w.id === id)!.y;
  await drag("second", -48 * 8, steady);
  await expect.poll(() => y("second")).toBeLessThan(50);
  await steady();

  // Down again, below everything: the page makes room.
  await drag("second", 48 * 10, async () => {});
  await expect.poll(() => y("second")).toBeGreaterThan(54);
  await expect.poll(height).toBeGreaterThan(before[0]);

  // Another layout has a height of its own: in this one the widgets are at the top.
  await page.getByRole("button", { name: "Medium" }).click();
  await expect.poll(height).toBeLessThan(1000);
  await page.getByRole("button", { name: "Wide" }).click();
  await expect.poll(height).toBeGreaterThan(before[0]);

  // Done: as tall as its widgets again.
  await item("second")
    .getByRole("button", { name: "Remove" })
    .evaluate((b: HTMLElement) => b.click());
  await expect(item("second")).toHaveCount(0);
  await settled();
  expect(await height()).toBeGreaterThan(before[0]);
  await page.getByRole("button", { name: "Done" }).first().click();
  await expect.poll(height).toBe(opened - 4 * 48); // without the four rows of the second

  // An empty page keeps nothing, so its message is in view.
  await page.getByRole("button", { name: "Edit layout" }).click();
  await item("first")
    .getByRole("button", { name: "Remove" })
    .evaluate((b: HTMLElement) => b.click());
  await expect.poll(height).toBeLessThan(1200);
});
