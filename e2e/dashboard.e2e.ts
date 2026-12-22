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
