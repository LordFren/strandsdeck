import { PAGE_ICONS, type PageIconName } from "./icons.generated.ts";

/** Pages store their icon as "ph:<Phosphor name>". */
const PREFIX = "ph:";

export const pageIconValue = (name: PageIconName) => `${PREFIX}${name}`;

/** The Phosphor icon a stored page icon refers to, if it's a known one. */
export function pageIconName(icon: string | undefined): PageIconName | undefined {
  if (!icon?.startsWith(PREFIX)) return undefined;
  const name = icon.slice(PREFIX.length);
  return (PAGE_ICONS as readonly string[]).includes(name) ? (name as PageIconName) : undefined;
}

/** What a page shows in the bar and tabs: its icon, else its initials. */
export function pageGlyph(p: { name: string; icon?: string }): { icon: PageIconName } | { text: string } {
  const icon = pageIconName(p.icon);
  if (icon) return { icon };
  const words = p.name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0]![0]! + words[1]![0]! : (words[0]?.[0] ?? "?");
  return { text: letters.toUpperCase() };
}
