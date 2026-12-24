import type { Page } from "@playwright/test";
import { articles, dashboard, expect, FEED, link, test, widget } from "./extension.ts";

// The trail of a fast sweep is a requested feature: a new glint must never cancel the ones still running.
test("a fast sweep over the favourites leaves a glint running on every one", async ({ deck }) => {
  const links = ["a", "b", "c", "d", "e"].map((x) => link(x));
  await deck.store({ dashboard: dashboard([widget({ id: "links", type: "links", w: 14, settings: { links } })]) });
  const page = await deck.open();
  const tiles = page.locator(".tile:not(.add) a");
  await expect(tiles).toHaveCount(5);
  await page.waitForTimeout(500);
  // Slow motion, so a slow computer can't let the first glint finish before the last one starts.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0.02 });

  const boxes = await Promise.all((await tiles.all()).map(async (t) => (await t.boundingBox())!));
  const y = boxes[0]!.y + boxes[0]!.height / 2;
  await page.mouse.move(boxes[0]!.x - 20, y);
  for (const b of boxes) await page.mouse.move(b.x + b.width / 2, y, { steps: 3 });

  const lit = await page.evaluate(() =>
    [...document.querySelectorAll(".hf-shine")]
      .filter((s) => [...s.querySelectorAll("path")].every((p) => p.getAnimations().some((a) => a.playState === "running")))
      .map((s) => {
        const r = s.querySelector("path")!.getBoundingClientRect();
        return r.x + r.width / 2;
      })
      .sort((a, b) => a - b),
  );
  expect(lit).toHaveLength(5);
  lit.forEach((x, i) => expect(Math.abs(x - boxes[i]!.x - boxes[i]!.width / 2)).toBeLessThan(3));
});

const opacity = (page: Page) => page.locator(".rail-tip").evaluate((e) => +getComputedStyle(e).opacity);

test("a button's tooltip doesn't stay after its dialog closes, but Tab still shows it", async ({ deck }) => {
  await deck.store({ dashboard: dashboard([]) });
  const page = await deck.open();
  for (const name of ["Settings", "Add widget"]) {
    const button = page.locator(`.rail [data-tip="${name}"]`);
    await button.click();
    await expect(page.locator("dialog[open]")).toBeVisible();
    await page.mouse.move(900, 860);
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await expect(button).toBeFocused();
    // Longer than it lingers and fades.
    await page.waitForTimeout(900);
    expect(await opacity(page), name).toBe(0);
  }
  await page.locator('.rail [data-tip="Settings"]').focus();
  await page.keyboard.press("Shift+Tab");
  await expect.poll(() => opacity(page)).toBe(1);
});

test.describe("with 150% display scaling", () => {
  test.use({ scale: 1.5 });

  // Rounded measurements once made a widget's height depend on itself, so it kept jumping between two.
  test("widgets that fit their content settle after the window is resized", async ({ deck }) => {
    const cache = articles(12);
    for (const item of cache[FEED]!.items) Object.assign(item, { image: "https://feed.example/image.jpg" });
    const settings = { layout: "cards", sources: [{ id: "f", url: FEED, title: "Feed" }] };
    const news = [
      widget({ id: "a", type: "news", w: 15, h: 10, settings }),
      widget({ id: "b", type: "news", y: 14, w: 24, h: 6, settings: { ...settings, limit: 6 } }),
    ];
    await deck.store({ dashboard: dashboard(news), "news-cache": cache });
    const page = await deck.open();
    await expect(page.locator(".cover")).toHaveCount(18);
    const cdp = await page.context().newCDPSession(page);
    const { windowId } = await cdp.send("Browser.getWindowForTarget");
    const jumping: number[] = [];
    for (let width = 1090; width < 1500; width += 27) {
      await cdp.send("Browser.setWindowBounds", { windowId, bounds: { width, height: 900 } });
      // Following the animation to a new height is fine; going back to the one just left, again and again, is not.
      const returns = await page.evaluate(async () => {
        const heights = () => [...document.querySelectorAll(".grid-stack-item")].map((e) => e.getAttribute("gs-h")).join();
        const start = performance.now();
        const seen = [heights()];
        let count = 0;
        while (performance.now() - start < 900) {
          await new Promise(requestAnimationFrame);
          const now = heights();
          if (now === seen.at(-1)) continue;
          if (now === seen.at(-2)) count++;
          seen.push(now);
        }
        return count;
      });
      if (returns > 2) jumping.push(width);
    }
    expect(jumping).toEqual([]);
  });
});
