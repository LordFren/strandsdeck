/** Rubber-band movement for the resize corners: follows the pointer, but never by more than `max` px. */
const LEAN_MAX = 7;
const LEAN_SOFTNESS = 20;

/** Offset for an element centred at (cx, cy) leaning toward the pointer at (px, py). */
export function leanToward(px: number, py: number, cx: number, cy: number, max = LEAN_MAX): { x: number; y: number } {
  const pull = (d: number) => max * Math.tanh(d / LEAN_SOFTNESS);
  return { x: pull(px - cx), y: pull(py - cy) };
}
