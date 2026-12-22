import { describe, expect, it } from "vitest";
import { pickGlint, POOL, type PoolEntry } from "./shine";

/** Plays the pool the way take() does: lighting an element takes a glint and leaves it running. */
function light(pool: PoolEntry[], el: string, now: number) {
  const pick = pickGlint(pool, el);
  const g = pick === "new" ? (pool.push({ el, at: now, running: true }), pool[pool.length - 1]!) : pick;
  Object.assign(g, { el, at: now, running: true });
  return pick;
}

// The fast-hover trail is a requested feature: earlier glints must keep running when the next item lights.
describe("shine trail", () => {
  it("keeps every earlier glint running on a fast sweep", () => {
    const pool: PoolEntry[] = [];
    ["a", "b", "c", "d"].forEach((el, i) => light(pool, el, i * 30));
    expect(pool.map((g) => [g.el, g.running])).toEqual([
      ["a", true],
      ["b", true],
      ["c", true],
      ["d", true],
    ]);
  });

  it("restarts only the element's own glint when it lights again", () => {
    const pool: PoolEntry[] = [];
    light(pool, "a", 0);
    light(pool, "b", 30);
    const again = light(pool, "a", 60);
    expect(again).toBe(pool[0]);
    expect(pool).toHaveLength(2);
    expect(pool[1]).toMatchObject({ el: "b", running: true });
  });

  it("reuses a finished glint before growing the pool", () => {
    const pool: PoolEntry[] = [];
    light(pool, "a", 0);
    pool[0]!.running = false;
    light(pool, "b", 500);
    expect(pool).toHaveLength(1);
  });

  it("takes the oldest only when the whole pool is busy", () => {
    const pool: PoolEntry[] = [];
    for (let i = 0; i < POOL; i++) light(pool, `e${i}`, i * 10);
    expect(pool).toHaveLength(POOL);
    expect(pickGlint(pool, "next")).toBe(pool[0]);
    expect(POOL).toBeGreaterThanOrEqual(6);
  });
});
