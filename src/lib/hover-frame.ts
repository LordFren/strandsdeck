/**
 * The animated outline around a widget in edit mode. Each corner is on a spring and moves a little toward the
 * pointer. The resize arcs on the bottom corners are drawn from the same points, so they move with it.
 *
 * Usage: `<div use:hoverFrame={{ arcs: true }}>`. All frames share one pointer listener and one animation loop.
 *
 * Everything else that can be hovered uses the static .hf / .hf-in classes in styles.css.
 */
import { leanToward } from "./lean";

interface HoverFrameOptions {
  /** Off: the element never lights up (e.g. widgets outside edit mode). */
  enabled?: boolean;
  /** Draw the resize arcs on the bottom corners. */
  arcs?: boolean;
  /** The element's corner radius; read from its computed style when left out. */
  radius?: number | (() => number);
  /** How far (px) outside the element the pointer still counts as near it. */
  reach?: number;
  /**
   * Selector of the surface the element lives on (e.g. "main"). The frame only lights while the
   * element actually under the pointer is on that surface, so a dialog, menu or bar layered on
   * top never wakes the widgets behind it. Defaults to the element itself.
   */
  surface?: string;
}

/** The outline's centre line runs this far outside the element. */
const OUT = 5;
/** Room around the outline for the glow and the arcs' shadow. */
const PAD = 24;
/** How far the whole frame moves toward the pointer, in px. */
const DRIFT = 4;
/** How far a corner stretches toward the pointer, and from how far away it starts to. */
const STRETCH = 7;
const STRETCH_RANGE = 72;
/** The arcs brighten when the pointer is this close to their corner. */
const ARC_NEAR = 44;
/** Low damping on purpose: the corners should overshoot. */
const STIFFNESS = 420;
const DAMPING = 15;

const SVG = "http://www.w3.org/2000/svg";
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Spring {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
}

const spring = (): Spring => ({ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 });

class Frame {
  /** Corners: top-left, top-right, bottom-right, bottom-left. */
  corners = [spring(), spring(), spring(), spring()];
  lit = false;
  svg?: SVGSVGElement;
  #line?: SVGPathElement;
  #arcs: SVGPathElement[] = [];
  #hideTimer?: ReturnType<typeof setTimeout>;
  /** Last drawn geometry: an unchanged frame writes nothing to the DOM (no style or layout work). */
  #drawn = "";
  /** While lit: a card that is resized (or reflows) redraws without the pointer moving. */
  #resize?: ResizeObserver;

  constructor(
    public host: HTMLElement,
    public opts: HoverFrameOptions,
  ) {}

  get enabled() {
    return this.opts.enabled !== false && this.host.isConnected;
  }

  radius() {
    const r = this.opts.radius;
    if (typeof r === "function") return r();
    if (typeof r === "number") return r;
    return parseFloat(getComputedStyle(this.host).borderTopLeftRadius) || 12;
  }

  #mount() {
    if (this.svg?.isConnected) return;
    if (getComputedStyle(this.host).position === "static") this.host.style.position = "relative";
    const svg = document.createElementNS(SVG, "svg");
    svg.classList.add("hover-frame");
    svg.setAttribute("aria-hidden", "true");
    const g = document.createElementNS(SVG, "g");
    g.setAttribute("transform", `translate(${PAD} ${PAD})`);
    const path = (cls: string) => {
      const p = document.createElementNS(SVG, "path");
      p.classList.add(cls);
      g.append(p);
      return p;
    };
    this.#line = path("line");
    this.#arcs = this.opts.arcs ? [path("arc"), path("arc")] : [];
    svg.append(g);
    this.host.append(svg);
    this.svg = svg;
    this.#drawn = "";
  }

  setLit(on: boolean) {
    if (on === this.lit) return;
    this.lit = on;
    clearTimeout(this.#hideTimer);
    this.host.classList.toggle("hover-framed", on);
    if (on) {
      this.#mount();
      this.render();
      this.#resize ??= new ResizeObserver(() => schedule());
      this.#resize.observe(this.host);
      // Next frame, so the fade-in transition runs from opacity 0.
      requestAnimationFrame(() => this.lit && this.svg?.classList.add("lit"));
    } else {
      this.#resize?.disconnect();
      for (const c of this.corners) ((c.tx = 0), (c.ty = 0));
      this.svg?.classList.remove("lit");
      // Take the outline out once it has faded and settled, so idle cards carry no extra nodes.
      this.#hideTimer = setTimeout(() => {
        if (!this.lit) this.svg?.remove();
      }, 900);
    }
  }

  /** Where each corner wants to be for a pointer at (px, py); null = at rest. */
  aim(p: { x: number; y: number } | null) {
    if (!p || reducedMotion()) {
      for (const c of this.corners) ((c.tx = 0), (c.ty = 0));
      return;
    }
    const r = this.host.getBoundingClientRect();
    const pull = (d: number, half: number) => DRIFT * Math.tanh((1.6 * d) / Math.max(half, 1));
    const dx = pull(p.x - (r.left + r.width / 2), r.width / 2);
    const dy = pull(p.y - (r.top + r.height / 2), r.height / 2);
    const at: [number, number][] = [
      [r.left - OUT, r.top - OUT],
      [r.right + OUT, r.top - OUT],
      [r.right + OUT, r.bottom + OUT],
      [r.left - OUT, r.bottom + OUT],
    ];
    this.corners.forEach((c, i) => {
      const [cx, cy] = at[i]!;
      const d = Math.hypot(p.x - cx, p.y - cy);
      const k = Math.max(0, 1 - d / STRETCH_RANGE);
      const s = leanToward(p.x, p.y, cx, cy, STRETCH);
      c.tx = dx + s.x * k;
      c.ty = dy + s.y * k;
    });
    this.#arcs.forEach((a, i) => {
      const [cx, cy] = at[i === 0 ? 2 : 3]!;
      a.classList.toggle("near", Math.hypot(p.x - cx, p.y - cy) < ARC_NEAR);
    });
  }

  /** Advances the springs; true while anything is still moving. */
  step(dt: number) {
    let moving = false;
    for (const c of this.corners) {
      for (const [pos, vel, target] of [
        ["x", "vx", "tx"],
        ["y", "vy", "ty"],
      ] as const) {
        const a = STIFFNESS * (c[target] - c[pos]) - DAMPING * c[vel];
        c[vel] += a * dt;
        c[pos] += c[vel] * dt;
        if (Math.abs(c[target] - c[pos]) > 0.02 || Math.abs(c[vel]) > 0.02) moving = true;
        else ((c[pos] = c[target]), (c[vel] = 0));
      }
    }
    return moving;
  }

  render() {
    if (!this.svg?.isConnected) return;
    const w = this.host.offsetWidth;
    const h = this.host.offsetHeight;

    const R = Math.max(0, Math.min(this.radius() + OUT, (w + 2 * OUT) / 2, (h + 2 * OUT) / 2));
    const [tl, tr, br, bl] = this.corners.map((c, i) => ({
      x: (i === 0 || i === 3 ? -OUT : w + OUT) + c.x,
      y: (i < 2 ? -OUT : h + OUT) + c.y,
    })) as [Pt, Pt, Pt, Pt];
    const n = (v: number) => v.toFixed(2);
    const arc = (x: number, y: number) => `A${n(R)} ${n(R)} 0 0 1 ${n(x)} ${n(y)}`;
    const d =
      `M${n(tl.x + R)} ${n(tl.y)}L${n(tr.x - R)} ${n(tr.y)}${arc(tr.x, tr.y + R)}` +
      `L${n(br.x)} ${n(br.y - R)}${arc(br.x - R, br.y)}` +
      `L${n(bl.x + R)} ${n(bl.y)}${arc(bl.x, bl.y - R)}` +
      `L${n(tl.x)} ${n(tl.y + R)}${arc(tl.x + R, tl.y)}Z`;
    if (d === this.#drawn) return;
    this.#drawn = d;
    this.svg.setAttribute("width", String(w + 2 * PAD));
    this.svg.setAttribute("height", String(h + 2 * PAD));
    this.svg.style.left = this.svg.style.top = `${-PAD}px`;
    this.#line?.setAttribute("d", d);

    if (this.#arcs.length) {
      // The dialog's arc: the corner's quarter circle, trimmed a little at both ends.
      const quarter = (cx: number, cy: number, from: number, to: number) => {
        const pt = (deg: number) => [cx + R * Math.cos((deg * Math.PI) / 180), cy + R * Math.sin((deg * Math.PI) / 180)];
        const [x1, y1] = pt(from);
        const [x2, y2] = pt(to);
        return `M${n(x1!)} ${n(y1!)}A${n(R)} ${n(R)} 0 0 1 ${n(x2!)} ${n(y2!)}`;
      };
      this.#arcs[0]!.setAttribute("d", quarter(br.x - R, br.y - R, 8, 82));
      this.#arcs[1]!.setAttribute("d", quarter(bl.x + R, bl.y - R, 98, 172));
    }
  }

  destroy() {
    clearTimeout(this.#hideTimer);
    this.#resize?.disconnect();
    this.host.classList.remove("hover-framed");
    this.svg?.remove();
  }
}

type Pt = { x: number; y: number };

// One shared pointer listener and animation loop for every frame

const frames = new Map<HTMLElement, Frame>();
let current: Frame | null = null;
let pointer: (Pt & { pressed: boolean }) | null = null;
let raf = 0;
let last = 0;
/** The pointer moved since the last frame: only then is the card under it looked up again. */
let pointerMoved = false;

/** The framed element under the pointer: inside one beats near one; nested ones beat their parents. */
function pick(p: Pt): Frame | null {
  let best: Frame | null = null;
  let bestScore = Infinity;
  const hit = document.elementFromPoint(p.x, p.y);
  for (const f of frames.values()) {
    if (!f.enabled) continue;
    const surface = f.opts.surface ? f.host.closest(f.opts.surface) : f.host;
    if (!hit || !surface?.contains(hit)) continue;
    const r = f.host.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const reach = f.opts.reach ?? 0;
    const dx = Math.max(r.left - p.x, 0, p.x - r.right);
    const dy = Math.max(r.top - p.y, 0, p.y - r.bottom);
    const dist = Math.hypot(dx, dy);
    if (dist > reach) continue;
    const score = dist * 1e7 + r.width * r.height;
    if (score < bestScore) [best, bestScore] = [f, score];
  }
  return best;
}

function tick(now: number) {
  raf = 0;
  const dt = Math.min(0.032, (now - (last || now)) / 1000) || 1 / 60;
  last = now;

  if (!pointerMoved) {
    // Pointer still: nothing to re-pick or re-aim.
  } else if (pointer) {
    // Holding the button (dragging, resizing): keep the same card lit and hold it still.
    const next = pointer.pressed && current?.enabled ? current : pick(pointer);
    if (next !== current) {
      current?.setLit(false);
      next?.setLit(true);
      current = next;
    }
    current?.aim(pointer.pressed ? null : pointer);
  } else if (current) {
    current.setLit(false);
    current = null;
  }

  pointerMoved = false;
  let moving = false;
  for (const f of frames.values()) {
    if (!f.svg?.isConnected) continue;
    if (f.step(dt)) moving = true;
    f.render();
  }
  // Keep going only while something moves: springs settling, or a card being dragged or resized.
  // A resize without pointer movement (sync, reflow) wakes the loop through the lit card's ResizeObserver.
  if (moving || (current && pointer?.pressed)) schedule();
  else last = 0;
}

function schedule() {
  if (!raf) raf = requestAnimationFrame(tick);
}

function onMove(e: PointerEvent) {
  if (e.pointerType === "touch") return;
  pointer = { x: e.clientX, y: e.clientY, pressed: (e.buttons & 1) === 1 };
  pointerMoved = true;
  // Outside edit mode no frame is enabled: skip the per-frame lookup entirely.
  if (!current && ![...frames.values()].some((f) => f.enabled)) return;
  schedule();
}
function onLeave(e: PointerEvent) {
  if (e.relatedTarget) return;
  pointer = null;
  pointerMoved = true;
  schedule();
}

let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  addEventListener("pointermove", onMove, { passive: true, capture: true });
  addEventListener("pointerdown", onMove, { passive: true, capture: true });
  addEventListener("pointerup", onMove, { passive: true, capture: true });
  document.addEventListener("pointerout", onLeave, { passive: true });
  addEventListener("blur", () => ((pointer = null), (pointerMoved = true), schedule()));
}

/** Svelte action: light this element with the hover frame while the pointer is on (or near) it. */
export function hoverFrame(node: HTMLElement, opts: HoverFrameOptions = {}) {
  const f = new Frame(node, opts);
  frames.set(node, f);
  listen();
  return {
    update(next: HoverFrameOptions = {}) {
      f.opts = next;
      // Turned on or off under a resting pointer (edit mode toggled): look again.
      pointerMoved = true;
      schedule();
      if (!f.enabled && f.lit) {
        f.setLit(false);
        if (current === f) current = null;
      }
      schedule();
    },
    destroy() {
      if (current === f) current = null;
      f.destroy();
      frames.delete(node);
    },
  };
}
