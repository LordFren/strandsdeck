/** Placement and keyboard handling shared by our popovers: dropdowns, menus and the colour picker. */

/** What a popover opens next to: an element's box, or a point (all four edges on it). */
type Anchor = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

export const atPoint = (x: number, y: number): Anchor => ({ left: x, right: x, top: y, bottom: y });

export interface Placement {
  /** Below the anchor (above it when there's no room), or beside it. */
  side?: "below" | "left" | "right";
  /** Below: lined up with the anchor's left edge, or centred on it. */
  align?: "start" | "center";
  /** Space between the anchor and the popover. */
  gap?: number;
  /** Space kept to the window's edges. */
  margin?: number;
}

/** Puts an open popover next to its anchor, kept on screen. */
export function placePopover(pop: HTMLElement, a: Anchor, { side = "below", align = "start", gap = 6, margin = 8 }: Placement = {}) {
  const { width, height } = pop.getBoundingClientRect();
  const onScreen = (at: number, size: number, room: number) => Math.max(margin, Math.min(at, room - size - margin));
  let left: number;
  let top: number;
  if (side === "below") {
    left = onScreen(align === "center" ? (a.left + a.right - width) / 2 : a.left, width, innerWidth);
    const fitsBelow = a.bottom + gap + height <= innerHeight - margin;
    top = fitsBelow ? a.bottom + gap : Math.max(margin, a.top - gap - height);
  } else {
    left = side === "right" ? a.right + gap : a.left - gap - width;
    top = onScreen(a.top, height, innerHeight);
  }
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
}

/** Arrow keys, Home and End move the focus through a menu's items, wrapping around. True when it handled the key. */
export function menuKey(e: KeyboardEvent, items: HTMLElement[]): boolean {
  const i = items.indexOf(document.activeElement as HTMLElement);
  const last = items.length - 1;
  const next = { ArrowDown: i === last ? 0 : i + 1, ArrowUp: i <= 0 ? last : i - 1, Home: 0, End: last }[e.key];
  if (next === undefined) return false;
  e.preventDefault();
  items[next]?.focus();
  return true;
}
