import { describe, expect, it } from "vitest";
import { findSpot, giveWay, staysPut, type Box } from "./drop";

/** Two rows of three 80×80 tiles, 8px apart: five favourites and "+ Add". */
const tiles: Box[] = [0, 1, 2, 3, 4, 5].map((i) => ({ x: (i % 3) * 88, y: Math.floor(i / 3) * 88, w: 80, h: 80 }));
const rows: Box[] = [0, 1, 2, 3].map((i) => ({ x: 0, y: i * 36, w: 200, h: 34 }));
const spot = (x: number, y: number) => findSpot(tiles, 5, x, y, false);
const shifts = (boxes: Box[], s: ReturnType<typeof findSpot>, vertical = false) =>
  boxes.map((_, i) => giveWay(boxes, s, i, vertical, 10, 4));

describe("landing spot", () => {
  it("is the same from either side of a gap", () => {
    expect(spot(70, 40)).toEqual({ index: 1, before: 0, after: 1 });
    expect(spot(100, 40)).toEqual({ index: 1, before: 0, after: 1 });
  });
  it("stays in the row pointed at", () => {
    expect(spot(5, 40)).toEqual({ index: 0, before: -1, after: 0 });
    expect(spot(250, 40)).toEqual({ index: 3, before: 2, after: -1 });
    expect(spot(5, 130)).toEqual({ index: 3, before: -1, after: 3 });
  });
  it("can be last, before the Add tile", () => {
    expect(spot(160, 130)).toEqual({ index: 5, before: 4, after: 5 });
    expect(spot(230, 130)).toEqual({ index: 5, before: 4, after: 5 });
  });
  it("goes by height in a list", () => {
    expect(findSpot(rows, 4, 190, 5, true)).toEqual({ index: 0, before: -1, after: 0 });
    expect(findSpot(rows, 4, 5, 60, true)).toEqual({ index: 2, before: 1, after: 2 });
    expect(findSpot(rows, 4, 5, 400, true)).toEqual({ index: 4, before: 3, after: -1 });
  });
  it("works in an empty widget", () => {
    expect(findSpot([], 0, 5, 5, false)).toEqual({ index: 0, before: -1, after: -1 });
    expect(findSpot([tiles[0]!], 0, 5, 5, false)).toEqual({ index: 0, before: -1, after: 0 });
  });
});

describe("staysPut", () => {
  it("is true on both sides of the dragged tile, and never for one from elsewhere", () => {
    const at = (index: number) => ({ index, before: -1, after: -1 });
    expect([0, 1, 2, 3].map((i) => staysPut(at(i), 1))).toEqual([false, true, true, false]);
    expect(staysPut(at(0), -1)).toBe(false);
  });
});

describe("giveWay", () => {
  it("opens the spot, and only in its own row", () => {
    expect(shifts(tiles, spot(100, 40))).toEqual([-10, 10, 4, 0, 0, 0]);
    expect(shifts(tiles, spot(250, 40))).toEqual([0, -4, -10, 0, 0, 0]);
    expect(shifts(tiles, spot(5, 130))).toEqual([0, 0, 0, 10, 4, 0]);
    expect(shifts(tiles, spot(230, 130))).toEqual([0, 0, 0, -4, -10, 10]);
  });
  it("moves rows up and down in a list", () => {
    expect(shifts(rows, findSpot(rows, 4, 5, 60, true), true)).toEqual([-4, -10, 10, 4]);
  });
});
