/** Where a dragged favourite would land, and how the tiles around that spot make room for it. */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Spot {
  /** Position in the list of favourites. */
  index: number;
  /** The tiles on either side of the landing spot, in the same row; -1 = none, the spot is at the row's end. */
  before: number;
  after: number;
}

/**
 * The landing spot for a pointer at (x, y): beside the nearest tile, on the side of its middle the pointer is on.
 * `boxes` are the tiles' places at rest, the first `count` of them favourites (the "+ Add" tile may follow).
 */
export function findSpot(boxes: Box[], count: number, x: number, y: number, vertical: boolean): Spot {
  let near = -1;
  let best = Infinity;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i]!;
    const d = Math.hypot(x - b.x - b.w / 2, y - b.y - b.h / 2);
    if (d < best) [near, best] = [i, d];
  }
  if (near < 0) return { index: 0, before: -1, after: -1 };
  const b = boxes[near]!;
  // On "+ Add" itself: last.
  const past = near < count && (vertical ? y > b.y + b.h / 2 : x > b.x + b.w / 2);
  const [before, after] = past ? [near, near + 1] : [near - 1, near];
  const sameRow = (i: number) => !!boxes[i] && (vertical || Math.abs(boxes[i]!.y - b.y) < 2);
  return { index: after, before: sameRow(before) ? before : -1, after: sameRow(after) ? after : -1 };
}

/** Dropping a favourite right beside its own place (`own`, -1 when it isn't in this list) changes nothing. */
export const staysPut = (spot: Spot, own: number) => own >= 0 && (spot.index === own || spot.index === own + 1);

/** How far tile `i` steps aside: `near` px for the two beside the spot, `far` px for the next one out in the row. */
export function giveWay(boxes: Box[], spot: Spot, i: number, vertical: boolean, near: number, far: number): number {
  const side = spot.before >= 0 && i <= spot.before ? -1 : spot.after >= 0 && i >= spot.after ? 1 : 0;
  if (!side) return 0;
  const beside = side < 0 ? spot.before : spot.after;
  if (i === beside) return side * near;
  const inRow = vertical || Math.abs(boxes[i]!.y - boxes[beside]!.y) < 2;
  return i === beside + side && inRow ? side * far : 0;
}
