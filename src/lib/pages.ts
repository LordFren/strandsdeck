import { findPage, newId } from "@/lib/schema";
import { store } from "./dashboard.svelte.ts";
import { ui } from "./ui.svelte.ts";
import { t } from "./i18n/core.ts";
import { moveItem } from "./util.ts";
import { remapLayouts } from "./layouts.ts";

/** Adds an empty page, switches to it and returns its id. */
export function addPage(name?: string): string {
  const id = newId("page");
  store.update((d) =>
    d.pages.push({ id, name: name?.trim().slice(0, 60) || t("page.placeholderNew", { n: d.pages.length + 1 }), widgets: [] }),
  );
  ui.selectPage(id);
  return id;
}

export function updatePage(id: string, patch: { name?: string; icon?: string }) {
  store.update((d) => {
    const p = findPage(d, id);
    if (!p) return;
    if (patch.name !== undefined && patch.name.trim()) p.name = patch.name.trim().slice(0, 60);
    if (patch.icon !== undefined) p.icon = patch.icon.trim() || undefined;
  });
}

export function movePage(index: number, delta: number) {
  store.update((d) => moveItem(d.pages, index, delta));
}

export function duplicatePage(id: string): string | undefined {
  const copyId = newId("page");
  let found = false;
  store.update((d) => {
    const src = findPage(d, id);
    if (!src) return;
    found = true;
    const ids = new Map(src.widgets.map((w) => [w.id, newId("w")]));
    d.pages.push({
      ...structuredClone(src),
      id: copyId,
      name: t("page.copyName", { name: src.name }).slice(0, 60),
      widgets: src.widgets.map((w) => ({ ...structuredClone(w), id: ids.get(w.id)! })),
      layouts: remapLayouts(src.layouts, ids),
    });
  });
  return found ? copyId : undefined;
}

/** Deletes a page after confirming if it has widgets. The last page can't be deleted. */
export function removePage(id: string): boolean {
  const d = store.dashboard;
  const page = d && findPage(d, id);
  if (!d || !page || d.pages.length === 1) return false;
  const count = page.widgets.length;
  if (count && !confirm(t("page.deleteConfirm", { name: page.name, n: count }))) return false;
  store.update((d) => {
    d.pages = d.pages.filter((p) => p.id !== id);
    if (d.startPage === id) d.startPage = "";
  });
  return true;
}

/** Make a page the one new tabs open on; pass "" to reopen the last page used instead. */
export function setStartPage(id: string) {
  store.update((d) => (d.startPage = id));
}
