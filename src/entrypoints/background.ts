import "@/lib/zod-setup";
import { browser, type Browser } from "wxt/browser";
import type { Dashboard } from "@/lib/schema";
import { DASHBOARD_KEY, fromStored, readLocal } from "@/lib/dashboard-io";
import { linkTargets } from "@/lib/favourites";
import { setLanguage, t } from "@/lib/i18n/core";
import { isAddable, quickAdd } from "@/lib/quick-add";

/**
 * Browser right-click menu: "Add page to StrandsDeck" / "Add link to StrandsDeck".
 * With several links widgets the items get a submenu listing them.
 */
const ROOTS = { page: "strandsdeck-page", link: "strandsdeck-link" } as const;
type Kind = keyof typeof ROOTS;

let signature = "";

/** `d`: the dashboard from a storage change event, so a save costs no extra storage read. */
async function buildMenus(d?: Dashboard) {
  const dash = d ?? (await readLocal());
  // Menu titles follow the language chosen in the dashboard (or the browser's, on "auto").
  setLanguage(dash.language);
  const targets = linkTargets(dash);
  const next = JSON.stringify([t("bg.addPage"), ...targets.map((x) => [x.widgetId, x.label])]);
  if (next === signature) return;
  signature = next;

  await browser.contextMenus.removeAll();
  for (const kind of Object.keys(ROOTS) as Kind[]) {
    const root = ROOTS[kind];
    browser.contextMenus.create({
      id: root,
      title: kind === "page" ? t("bg.addPage") : t("bg.addLink"),
      contexts: [kind],
      documentUrlPatterns: ["http://*/*", "https://*/*", "file:///*"],
    });
    if (targets.length > 1) {
      for (const x of targets) {
        browser.contextMenus.create({ id: `${root}|${x.pageId}|${x.widgetId}`, parentId: root, title: x.label, contexts: [kind] });
      }
    }
  }
}

async function flash(tabId: number | undefined, text: string, color: string) {
  const action = browser.action ?? (browser as unknown as { browserAction: typeof browser.action }).browserAction;
  if (!action || tabId === undefined) return;
  await action.setBadgeBackgroundColor({ color, tabId });
  await action.setBadgeText({ text, tabId });
  setTimeout(() => void action.setBadgeText({ text: "", tabId }), 2500);
}

async function onClicked(info: Browser.contextMenus.OnClickData, tab?: Browser.tabs.Tab) {
  const [root, pageId, widgetId] = String(info.menuItemId).split("|");
  const kind = root === ROOTS.link ? "link" : root === ROOTS.page ? "page" : null;
  if (!kind) return;
  // Firefox gives the link text; Chrome only the URL, so the title falls back to the host name.
  const url = kind === "link" ? info.linkUrl : (info.pageUrl ?? tab?.url);
  const title = kind === "link" ? (info as { linkText?: string }).linkText : tab?.title;
  if (!isAddable(url)) return flash(tab?.id, "✕", "#ef4444");
  try {
    setLanguage((await readLocal()).language); // a new "Favourites" list gets a name in the right language
    const r = await quickAdd(
      { url, title, favIconUrl: kind === "page" ? tab?.favIconUrl : undefined },
      pageId && widgetId ? { pageId, widgetId } : undefined,
    );
    await flash(tab?.id, r.duplicate ? "=" : "✓", r.duplicate ? "#f59e0b" : "#22c55e");
  } catch (err) {
    console.error("StrandsDeck: could not add favourite", err);
    await flash(tab?.id, "✕", "#ef4444");
  }
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(() => void buildMenus());
  browser.runtime.onStartup?.addListener(() => void buildMenus());
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && DASHBOARD_KEY in changes) void buildMenus(fromStored(changes[DASHBOARD_KEY]!.newValue));
  });
  browser.contextMenus.onClicked.addListener((info, tab) => void onClicked(info, tab));
  void buildMenus();
});
