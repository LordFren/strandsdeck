/**
 * The hover shine: a short glint that runs along an element's outline (.hf, .btn, .hf-in) when it is hovered or
 * focused. It starts where the pointer came in, or for the keyboard on the side of the previous element, and runs
 * both ways round for a quarter of the outline, up to TRAVEL_MAX px.
 *
 * THE TRAIL IS INTENDED: when hovering fast across items, the earlier glints keep running. Never cancel a glint
 * because another element lit up. They are pooled (pickGlint), and only a full pool reuses the oldest one. Covered
 * by shine.test.ts.
 *
 * Uses one delegated listener and Web Animations, so nothing runs in between. Off with reduced motion.
 */

const TARGET = ".hf, .btn, .hf-in";
const SVG = "http://www.w3.org/2000/svg";
/** Each half runs a quarter of the outline (entry to the midpoint), capped for long outlines. */
const TRAVEL_SHARE = 0.25;
const TRAVEL_MAX = 150;
/** Longer runs take longer, so the speed looks about the same. */
const DURATION_MIN = 340;
const DURATION_MAX = 460;
/** Length of each glint: a share of the outline, capped so big cards get a short sharp one. */
const DASH_SHARE = 0.14;
const DASH_MAX = 56;
/** A focus move counts as keyboard-driven for this long after a key press. */
const KEY_WINDOW = 800;
/** Enough for a fast sweep across a row or menu to keep its whole trail. */
export const POOL = 6;

interface Geometry {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  r: number;
}
interface Point {
  x: number;
  y: number;
}
interface Glint {
  svg: SVGSVGElement;
  paths: SVGPathElement[];
  anims: Animation[];
  el: Element | null;
  at: number;
}

/** What pickGlint needs to know about a pooled glint. */
export interface PoolEntry {
  el: unknown;
  at: number;
  running: boolean;
}

/**
 * Which glint to light `el` with. The order is what keeps the trail:
 *   1. el's own glint (it re-lit: restart just that one),
 *   2. a glint that has finished,
 *   3. "new": a fresh one while the pool has room,
 *   4. only when all are busy: the one that started longest ago.
 * A running glint of another element is never picked while 2 or 3 is possible.
 */
export function pickGlint<T extends PoolEntry>(pool: T[], el: unknown, size = POOL): T | "new" {
  const own = pool.find((g) => g.el === el);
  if (own) return own;
  const free = pool.find((g) => !g.running);
  if (free) return free;
  if (pool.length < size) return "new";
  return pool.reduce((a, b) => (a.at <= b.at ? a : b));
}

let started = false;
let current: Element | null = null;
let pointer: Point | null = null;
let lastKey = 0;
let lastFocus: Point | null = null;
const pool: Glint[] = [];
let reduce: MediaQueryList | null = null;

export function startShine() {
  if (started || typeof document === "undefined") return;
  started = true;
  reduce = matchMedia("(prefers-reduced-motion: reduce)");
  // The pointer's last position: pointerover arrives before the move that caused it, so this is
  // where the pointer was just before it entered.
  document.addEventListener("pointermove", (e) => (pointer = { x: e.clientX, y: e.clientY }), { capture: true, passive: true });
  document.addEventListener("keydown", () => (lastKey = performance.now()), true);
  document.addEventListener("pointerover", onPointerOver, { capture: true, passive: true });
  document.addEventListener("focusin", onFocusIn, true);
}

function targetOf(node: EventTarget | null): HTMLElement | null {
  const el = node instanceof Element ? (node.closest(TARGET) as HTMLElement | null) : null;
  if (!el || el.matches(":disabled, [aria-disabled='true']") || el.closest(".measure, [inert]")) return null;
  return el;
}

function onPointerOver(e: PointerEvent) {
  const el = targetOf(e.target);
  const from = pointer;
  const to = { x: e.clientX, y: e.clientY };
  pointer = to;
  if (el === current) return;
  current = el;
  if (!el || !from || e.pointerType === "touch") return;
  const g = geometry(el);
  // Trace the pointer's path back from its first point inside to where it crossed the outline.
  if (g) shine(el, g, crossing(g, to, { x: from.x - to.x, y: from.y - to.y }));
}

function onFocusIn(e: FocusEvent) {
  const el = targetOf(e.target);
  const from = lastFocus;
  if (el) {
    const r = el.getBoundingClientRect();
    lastFocus = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  // Only keyboard moves: a click focuses what the pointer already lit.
  if (!el || !from || performance.now() - lastKey > KEY_WINDOW || !el.matches(":focus-visible")) return;
  // Menus light only the hovered row while the pointer is in them (styles.css).
  const list = el.closest("[role='menu'], [role='listbox'], nav, ul");
  if (el.matches(".hf-in") && list?.matches(":hover") && !el.matches(":hover")) return;
  current = el;
  const g = geometry(el);
  if (!g) return;
  const c = { x: (g.x0 + g.x1) / 2, y: (g.y0 + g.y1) / 2 };
  shine(el, g, crossing(g, c, { x: from.x - c.x, y: from.y - c.y }));
}

/** The outline's centre line as a rounded rect, in viewport coordinates. */
function geometry(el: HTMLElement): Geometry | null {
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  const cs = getComputedStyle(el);
  const width = parseFloat(cs.outlineWidth) || 2;
  // .hf / .btn: offset out from the border box; .hf-in: a negative offset, just inside.
  const d = (parseFloat(cs.outlineOffset) || 0) + width / 2;
  const x0 = r.left - d,
    y0 = r.top - d,
    x1 = r.right + d,
    y1 = r.bottom + d;
  const raw = cs.borderTopLeftRadius;
  const br = raw.endsWith("%") ? (parseFloat(raw) / 100) * r.width : parseFloat(raw) || 0;
  const rad = Math.max(0, Math.min(br > 0 ? br + d : 0, (x1 - x0) / 2, (y1 - y0) / 2));
  return { x0, y0, x1, y1, r: rad };
}

/** Where a ray from `p` (clamped inside the box) heading along `v` leaves the box's rectangle. */
function crossing(g: Geometry, p: Point, v: Point): Point {
  const x = Math.min(g.x1, Math.max(g.x0, p.x));
  const y = Math.min(g.y1, Math.max(g.y0, p.y));
  let { x: vx, y: vy } = v;
  if (!vx && !vy) {
    // No movement to go by: the nearest edge.
    const dl = x - g.x0,
      dr = g.x1 - x,
      dt = y - g.y0,
      db = g.y1 - y;
    const m = Math.min(dl, dr, dt, db);
    return m === dl ? { x: g.x0, y } : m === dr ? { x: g.x1, y } : m === dt ? { x, y: g.y0 } : { x, y: g.y1 };
  }
  const tx = vx > 0 ? (g.x1 - x) / vx : vx < 0 ? (g.x0 - x) / vx : Infinity;
  const ty = vy > 0 ? (g.y1 - y) / vy : vy < 0 ? (g.y0 - y) / vy : Infinity;
  const t = Math.max(0, Math.min(tx, ty));
  return { x: Math.min(g.x1, Math.max(g.x0, x + vx * t)), y: Math.min(g.y1, Math.max(g.y0, y + vy * t)) };
}

/** Clockwise from the end of the top-left corner. */
function pathOf({ x0, y0, x1, y1, r }: Geometry, dx: number, dy: number): string {
  const n = (v: number) => Math.round(v * 10) / 10;
  const X0 = n(x0 - dx),
    Y0 = n(y0 - dy),
    X1 = n(x1 - dx),
    Y1 = n(y1 - dy),
    R = n(r);
  const a = (x: number, y: number) => (R ? `A${R} ${R} 0 0 1 ${n(x)} ${n(y)}` : `L${n(x)} ${n(y)}`);
  return (
    `M${n(X0 + R)} ${Y0}H${n(X1 - R)}${a(X1, Y0 + R)}V${n(Y1 - R)}${a(X1 - R, Y1)}` +
    `H${n(X0 + R)}${a(X0, Y1 - R)}V${n(Y0 + R)}${a(X0 + R, Y0)}Z`
  );
}

/** A point on (or next to) the rectangle as a distance along the rounded path, and the path's length. */
function along(g: Geometry, p: Point): { at: number; length: number } {
  const { x0, y0, x1, y1, r } = g;
  const sw = x1 - x0 - 2 * r,
    sh = y1 - y0 - 2 * r,
    q = (Math.PI / 2) * r;
  const length = 2 * sw + 2 * sh + 4 * q;
  // Segment starts, clockwise: top, TR, right, BR, bottom, BL, left, TL.
  const s = [0, sw, sw + q, sw + q + sh, sw + 2 * q + sh, 2 * sw + 2 * q + sh, 2 * sw + 3 * q + sh, 2 * sw + 3 * q + 2 * sh];
  const corner = (cx: number, cy: number, start: number, from0: number) => {
    // Angle on the corner's arc, measured clockwise from where the arc starts.
    let ang = Math.atan2(p.y - cy, p.x - cx) - from0;
    while (ang < 0) ang += 2 * Math.PI;
    return start + r * Math.min(Math.PI / 2, ang);
  };
  const eps = 0.5;
  const { x: px, y: py } = p;
  let at: number;
  if (Math.abs(py - y0) < eps && px >= x0 + r && px <= x1 - r) at = s[0]! + (px - x0 - r);
  else if (Math.abs(px - x1) < eps && py >= y0 + r && py <= y1 - r) at = s[2]! + (py - y0 - r);
  else if (Math.abs(py - y1) < eps && px >= x0 + r && px <= x1 - r) at = s[4]! + (x1 - r - px);
  else if (Math.abs(px - x0) < eps && py >= y0 + r && py <= y1 - r) at = s[6]! + (y1 - r - py);
  else {
    const cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2;
    if (px > cx && py < cy) at = corner(x1 - r, y0 + r, s[1]!, -Math.PI / 2);
    else if (px > cx) at = corner(x1 - r, y1 - r, s[3]!, 0);
    else if (py > cy) at = corner(x0 + r, y1 - r, s[5]!, Math.PI / 2);
    else at = corner(x0 + r, y0 + r, s[7]!, Math.PI);
  }
  return { at, length };
}

/** The target's layer: an open dialog or popover (top layer), else the page. */
function host(el: HTMLElement): { root: Element; dx: number; dy: number } {
  let layer: Element | null = el.closest("dialog[open]");
  if (!layer) {
    try {
      layer = el.closest(":popover-open");
    } catch {
      layer = null; // no :popover-open support
    }
  }
  if (!layer) return { root: document.body, dx: 0, dy: 0 };
  const r = layer.getBoundingClientRect();
  return { root: layer, dx: r.left + layer.clientLeft - layer.scrollLeft, dy: r.top + layer.clientTop - layer.scrollTop };
}

/** A glint to draw with: the element's own if it is still running, else a free one, else the oldest. */
function take(el: Element): Glint {
  const entries = pool.map((g) => ({ g, el: g.el, at: g.at, running: g.anims.some((a) => a.playState === "running") }));
  const pick = pickGlint(entries, el);
  let g: Glint;
  if (pick === "new") {
    const svg = document.createElementNS(SVG, "svg");
    svg.classList.add("hf-shine");
    svg.setAttribute("aria-hidden", "true");
    const paths = [0, 1].map(() => svg.appendChild(document.createElementNS(SVG, "path")));
    g = { svg, paths, anims: [], el: null, at: 0 };
    pool.push(g);
  } else g = pick.g;
  for (const a of g.anims) a.cancel();
  g.anims = [];
  g.el = el;
  g.at = performance.now();
  return g;
}

function shine(el: HTMLElement, g: Geometry, entry: Point) {
  if (reduce?.matches) return;
  const { root, dx, dy } = host(el);
  const glint = take(el);
  glint.svg.classList.toggle("in-layer", root !== document.body);
  if (glint.svg.parentNode !== root) root.appendChild(glint.svg);

  const { at, length } = along(g, entry);
  const dash = Math.min(DASH_MAX, length * DASH_SHARE);
  const travel = Math.min(TRAVEL_MAX, length * TRAVEL_SHARE);
  const duration = Math.round(DURATION_MIN + (DURATION_MAX - DURATION_MIN) * Math.min(1, travel / TRAVEL_MAX));
  const d = pathOf(g, dx, dy);
  // Each glint is one dash per lap (pattern period = the outline), centred on the entry to begin with.
  // A dash covers [p, p + dash] when dashoffset = -p; one half runs forward, the other backward.
  const start = at - dash / 2;
  const timing: KeyframeAnimationOptions = { duration, easing: "cubic-bezier(0.25, 0.6, 0.3, 1)" };
  glint.paths.forEach((p, i) => {
    p.setAttribute("d", d);
    p.style.strokeDasharray = `${dash} ${Math.max(0, length - dash)}`;
    const end = i === 0 ? start + travel : start - travel;
    glint.anims.push(
      p.animate(
        [
          { strokeDashoffset: -start, opacity: 0 },
          { strokeDashoffset: -(start + (end - start) * 0.12), opacity: 1, offset: 0.12 },
          // Fades as it slows, so it never seems to stop on the line.
          { strokeDashoffset: -(start + (end - start) * 0.6), opacity: 0.55, offset: 0.6 },
          { strokeDashoffset: -end, opacity: 0 },
        ],
        timing,
      ),
    );
  });
}
