// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { atPoint, menuKey, placePopover, type Placement } from "./popover";

/** Places a 200 × 100 popover in a 1000 × 600 window. */
function place(anchor: { left: number; top: number; width: number; height: number }, o?: Placement) {
  const pop = document.createElement("div");
  pop.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
  placePopover(pop, new DOMRect(anchor.left, anchor.top, anchor.width, anchor.height), o);
  return [parseFloat(pop.style.left), parseFloat(pop.style.top)];
}

beforeEach(() => {
  window.innerWidth = 1000;
  window.innerHeight = 600;
});

describe("placePopover", () => {
  it("opens below, or above when there's no room", () => {
    expect(place({ left: 100, top: 100, width: 80, height: 30 })).toEqual([100, 136]);
    expect(place({ left: 100, top: 550, width: 80, height: 30 })).toEqual([100, 444]);
  });
  it("stays inside the window", () => {
    expect(place({ left: 950, top: 100, width: 40, height: 30 })[0]).toBe(792);
    expect(place({ left: 0, top: 100, width: 40, height: 30 }, { align: "center" })[0]).toBe(8);
    expect(place({ left: 20, top: 580, width: 40, height: 10 }, { side: "right", gap: 14 })).toEqual([74, 492]);
  });
  it("opens beside, centred, or at a point", () => {
    expect(place({ left: 900, top: 50, width: 40, height: 40 }, { side: "left", gap: 14 })).toEqual([686, 50]);
    expect(place({ left: 400, top: 100, width: 40, height: 30 }, { align: "center", gap: 8 })).toEqual([320, 138]);
    const pop = document.createElement("div");
    pop.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
    placePopover(pop, atPoint(300, 590), { gap: 0, margin: 4 });
    expect([pop.style.left, pop.style.top]).toEqual(["300px", "490px"]);
  });
});

describe("menuKey", () => {
  it("moves through the items, wrapping around, and leaves other keys alone", () => {
    document.body.innerHTML = "<button>1</button><button>2</button><button>3</button>";
    const items = [...document.querySelectorAll("button")];
    const press = (key: string) => {
      const handled = menuKey(new KeyboardEvent("keydown", { key }), items);
      return handled ? items.indexOf(document.activeElement as HTMLButtonElement) + 1 : null;
    };
    expect(["ArrowUp", "ArrowDown", "ArrowDown", "End", "Home", "ArrowUp", "a"].map(press)).toEqual([3, 1, 2, 3, 1, 3, null]);
  });
});
