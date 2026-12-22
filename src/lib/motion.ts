/**
 * Shared Svelte transitions.
 *
 * popOut is the reverse of the CSS `pop-in`. Use it as `out:popOut|global` on an element that its parent `{#if}`
 * removes. It sets `--out` (1 to 0) while it runs, which a dialog's ::backdrop uses to fade out too.
 */
import { cubicOut } from "svelte/easing";
import type { TransitionConfig } from "svelte/transition";

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function popOut(node: Element, { duration = 130, y = 4, scale = 0.98 } = {}): TransitionConfig {
  return {
    duration: reduced() ? 0 : duration,
    easing: cubicOut,
    css: (t) => `opacity: ${t}; transform: translateY(${(1 - t) * y}px) scale(${scale + (1 - scale) * t});`,
    tick: (t) => (node as HTMLElement).style?.setProperty("--out", String(t)),
  };
}

/** For tiles sliding to a new place: overshoots a little (about 4%) and settles back. */
export const settle = (t: number) => 1 + 1.9 * (t - 1) ** 3 + 0.9 * (t - 1) ** 2;
/** A duration for animations run from code; none with reduced motion (styles.css sees to the ones in CSS). */
export const motionTime = (ms: number) => (reduced() ? 0 : ms);

/** Rises 4px into place while fading in: content swapped in place (a settings section, a page). */
export function riseIn(_node: Element, { duration = 160, y = 4, x = 0, delay = 0 } = {}): TransitionConfig {
  return {
    duration: reduced() ? 0 : duration,
    delay: reduced() ? 0 : delay,
    easing: cubicOut,
    css: (t) => `opacity: ${t}; transform: translate(${(1 - t) * x}px, ${(1 - t) * y}px);`,
  };
}
