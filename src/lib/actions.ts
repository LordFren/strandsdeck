import { addFavourite, removeFavourite, type LinkRef } from "./favourites.ts";
import { store } from "./dashboard.svelte.ts";
import { toasts } from "./toast.svelte.ts";
import { safeLink } from "./util.ts";
import { t } from "./i18n/core.ts";

export function removeFavouriteWithUndo(ref: LinkRef) {
  let removed: ReturnType<typeof removeFavourite> = null;
  store.update((d) => {
    removed = removeFavourite(d, ref);
  });
  const r = removed as ReturnType<typeof removeFavourite>;
  if (!r) return;
  toasts.show(t("toast.removed", { title: r.fav.title }), {
    label: t("toast.undo"),
    run: () => store.update((d) => void addFavourite(d, r.fav, { pageId: ref.pageId, widgetId: ref.widgetId }, r.index)),
  });
}

export async function copyLink(url: string) {
  await navigator.clipboard.writeText(url);
  toasts.show(t("toast.linkCopied"));
}

/** Open an address in a new tab; one that could run code is ignored. */
export function openInNewTab(url: string) {
  const safe = safeLink(url);
  if (safe) window.open(safe, "_blank", "noopener");
}
