import { tick } from "svelte";
import { findWidget, type Page } from "@/lib/schema";
import { news } from "@/widgets/news/state.svelte";
import { copyLink, openInNewTab, removeFavouriteWithUndo } from "./actions.ts";
import { store } from "./dashboard.svelte.ts";
import { getFavourite, moveFavourite, type LinkRef } from "./favourites.ts";
import { t } from "./i18n.svelte.ts";
import { duplicatePage, removePage, setStartPage } from "./pages.ts";
import { iconKey } from "./icon-cache.ts";
import { siteIcons } from "./site-icons.svelte.ts";
import { ui, type MenuItem } from "./ui.svelte.ts";

function pageItems(id: string): MenuItem[] {
  const isStart = store.dashboard?.startPage === id;
  return [
    { label: t("page.menu.edit"), icon: "edit", run: () => (ui.pageEditor = { mode: "edit", id }) },
    isStart
      ? { label: t("page.menu.stopStart"), icon: "star", run: () => setStartPage("") }
      : { label: t("page.menu.setStart"), icon: "star", run: () => setStartPage(id) },
    {
      label: t("page.menu.duplicate"),
      icon: "copy",
      run: () => {
        const copy = duplicatePage(id);
        if (copy) ui.selectPage(copy);
      },
    },
    { label: t("page.menu.new"), icon: "plus", run: () => (ui.pageEditor = { mode: "new" }) },
    { label: t("page.menu.delete"), icon: "trash", danger: true, divider: true, run: () => void removePage(id) },
  ];
}

/** Reordering for people who can't drag. Focus stays on the moved tile. */
function moveItems(ref: LinkRef): MenuItem[] {
  const links = (findWidget(store.dashboard!, ref.pageId, ref.widgetId)?.settings as { links?: { id: string }[] } | undefined)?.links ?? [];
  const i = links.findIndex((l) => l.id === ref.linkId);
  const go = (index: number) => () => {
    store.update((d) => void moveFavourite(d, ref, ref, index));
    void tick().then(() => document.querySelector<HTMLElement>(`[data-link-id="${CSS.escape(ref.linkId)}"] a`)?.focus());
  };
  const items: MenuItem[] = [];
  if (i > 0) items.push({ label: t("menu.moveLeft"), icon: "arrow-left", run: go(i - 1) });
  // The drop index counts the tile itself, so one place right is two on.
  if (i >= 0 && i < links.length - 1) items.push({ label: t("menu.moveRight"), icon: "arrow-right", run: go(i + 2) });
  return items;
}

/** For a favourite whose icon isn't on this device yet. */
function saveIconItem(fav: { url: string; icon?: string }): MenuItem[] {
  const wanted = siteIcons.enabled ? siteIcons.missing.filter((w) => w.key === iconKey(fav.url, fav.icon)) : [];
  return wanted.length ? [{ label: t("menu.saveIcon"), icon: "image", run: () => void siteIcons.save(wanted) }] : [];
}

/** Right-click menu. Shift+right-click, text fields and selected text keep the browser's own menu. */
export function openContextMenu(e: MouseEvent, page: Page) {
  const el = e.target as HTMLElement;
  if (e.shiftKey || el.closest("input, textarea, select, [contenteditable], dialog, [popover], .panel")) return;
  if (getSelection()?.toString()) return;
  e.preventDefault();
  // From the keyboard (the Menu key, Shift+F10): at the focused element, not at the (0, 0) the event carries.
  const fromKeys = (e as PointerEvent).pointerType === "" || (!e.clientX && !e.clientY);
  const at = fromKeys ? el.getBoundingClientRect() : null;
  const x = at ? at.left + Math.min(24, at.width / 2) : e.clientX;
  const y = at ? at.bottom : e.clientY;

  const railPage = el.closest<HTMLElement>("[data-rail-page]");
  if (railPage) {
    ui.contextMenu = { x, y, items: pageItems(railPage.dataset.railPage!) };
    return;
  }

  const items: MenuItem[] = [];
  const article = el.closest<HTMLElement>("[data-news-key]");
  if (article && !ui.editing) newsItems(article, items);
  const tile = el.closest<HTMLElement>("[data-link-id]");
  const widgetEl = el.closest<HTMLElement>(".grid-stack-item");
  if (tile && !ui.editing) {
    const ref: LinkRef = { pageId: tile.dataset.pageId!, widgetId: tile.dataset.widgetId!, linkId: tile.dataset.linkId! };
    const fav = getFavourite(store.dashboard!, ref);
    if (fav) {
      items.push(
        { label: t("menu.openNewTab"), icon: "external", run: () => openInNewTab(fav.url) },
        { label: t("menu.editFavourite"), icon: "edit", run: () => (ui.linkEditor = { mode: "edit", ref }) },
        { label: t("menu.copyLink"), icon: "copy", run: () => void copyLink(fav.url) },
        ...saveIconItem(fav),
        ...moveItems(ref),
        { label: t("menu.removeFavourite"), icon: "trash", danger: true, run: () => removeFavouriteWithUndo(ref) },
      );
    }
  }
  const widgetId = widgetEl?.getAttribute("gs-id");
  if (widgetId) {
    items.push({ label: t("menu.widgetSettings"), icon: "settings", divider: items.length > 0, run: () => (ui.configuringId = widgetId) });
  }
  const target = tile ? { pageId: tile.dataset.pageId!, widgetId: tile.dataset.widgetId } : { pageId: page.id };
  items.push(
    { label: t("menu.addFavourite"), icon: "star", divider: items.length > 0, run: () => (ui.linkEditor = { mode: "add", target }) },
    { label: t("menu.addWidget"), icon: "plus", run: () => ((ui.editing = true), (ui.addWidgetOpen = true)) },
    { label: t("menu.changeBackground"), icon: "image", run: () => ui.openSettings("appearance") },
    ui.editing
      ? { label: t("action.doneEditing"), icon: "check", run: () => (ui.editing = false) }
      : { label: t("action.editLayout"), icon: "layout", run: () => (ui.editing = true) },
    { label: t("menu.settings"), icon: "settings", divider: true, run: () => ui.openSettings() },
  );
  ui.contextMenu = { x, y, items };
}

function newsItems(el: HTMLElement, items: MenuItem[]) {
  const { newsKey: key, newsLink: link, newsSource: sourceId, widgetId, pageId } = el.dataset;
  if (!key || !link) return;
  const widget = findWidget(store.dashboard!, pageId, widgetId);
  const source = (widget?.settings.sources as { id: string; title: string; siteUrl?: string; url: string }[] | undefined)?.find(
    (s) => s.id === sourceId,
  );
  const read = !!news.read[key];
  items.push(
    { label: t("menu.openNewTab"), icon: "external", run: () => (news.setRead([key], true), openInNewTab(link)) },
    { label: t("menu.copyLink"), icon: "copy", run: () => void copyLink(link) },
    { label: read ? t("news.markUnread") : t("news.markRead"), icon: "check", run: () => news.setRead([key], !read) },
  );
  if (source) {
    items.push(
      {
        label: t("news.addSourceToFavourites", { source: source.title }),
        icon: "star",
        run: () => (ui.linkEditor = { mode: "add", initial: { url: source.siteUrl ?? new URL(link).origin, title: source.title } }),
      },
      {
        label: t("news.hideSource", { source: source.title }),
        icon: "close",
        danger: true,
        run: () =>
          store.update((d) => {
            const w = findWidget(d, pageId, widgetId);
            const s = (w?.settings.sources as { id: string; enabled: boolean }[] | undefined)?.find((x) => x.id === sourceId);
            if (s) s.enabled = false;
          }),
      },
    );
  }
}
