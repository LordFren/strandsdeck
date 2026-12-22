import { findWidget } from "@/lib/schema";
import { mutateDashboard, readLocal } from "./dashboard-io.ts";
import { addFavourite, linkTargets, makeFavourite, type LinkTarget } from "./favourites.ts";
import { rememberTabIcon, savesIcons } from "./icon-cache.ts";
import { normalizeUrl } from "./util.ts";
import { t as tr } from "./i18n/core.ts";

export type QuickAddResult = { added: boolean; duplicate: boolean; label: string };

export function isAddable(url: string | undefined): url is string {
  return !!url && /^(https?|file):/i.test(url);
}

/**
 * Add a favourite from outside the new tab page (toolbar popup, browser context menu).
 * Skips it when the same address is already in that list.
 */
export async function quickAdd(
  input: { url: string; title?: string; favIconUrl?: string },
  target?: { pageId: string; widgetId?: string; newList?: boolean },
): Promise<QuickAddResult> {
  const fav = makeFavourite(input);
  let keepIcon = false;
  const result = await mutateDashboard((d) => {
    keepIcon = savesIcons(d);
    const t = target?.widgetId ? linkTargets(d).find((x) => x.widgetId === target.widgetId) : undefined;
    const existing = t && findWidget(d, t.pageId, t.widgetId);
    const links = (existing?.settings as { links?: { url: string }[] } | undefined)?.links ?? [];
    if (!target?.newList && links.some((l) => normalizeUrl(l.url) === fav.url)) {
      return { added: false, duplicate: true, label: t!.label };
    }
    const ref = addFavourite(d, fav, target);
    const label = linkTargets(d).find((x) => x.widgetId === ref.widgetId)?.label ?? tr("default.favouritesTitle");
    return { added: true, duplicate: false, label };
  });
  if (result.added && keepIcon) await rememberTabIcon(fav.url, input.favIconUrl);
  return result;
}

export async function currentTargets(): Promise<LinkTarget[]> {
  return linkTargets(await readLocal());
}
