import { describe, expect, it } from "vitest";
import { boxAbove, clearSpot } from "../links/clear-spot.ts";

const SIZE = { width: 100, height: 40 };
const FIRST = { x: 200, y: 200 };
const SECOND = { x: 400, y: 200 };

describe("clearSpot", () => {
  it("takes the first point when nothing is there", () => {
    expect(clearSpot([FIRST, SECOND], SIZE, [])).toEqual(FIRST);
  });

  it("goes under the point when something is over it", () => {
    const taken = [boxAbove({ x: 230, y: 190 }, SIZE)];
    expect(clearSpot([FIRST, SECOND], SIZE, taken)).toEqual({ x: 200, y: 240 });
  });

  it("goes on the point when there is only room between two others", () => {
    const taken = [boxAbove({ x: 200, y: 175 }, SIZE), boxAbove({ x: 200, y: 270 }, SIZE)];
    expect(clearSpot([FIRST, SECOND], SIZE, taken)).toEqual({ x: 200, y: 220 });
  });

  it("goes to the next point when both sides are taken", () => {
    const taken = [boxAbove({ x: 200, y: 220 }, SIZE)];
    expect(clearSpot([FIRST, SECOND], SIZE, taken)).toEqual(SECOND);
  });

  it("has no place when every point is taken or out of view", () => {
    expect(clearSpot([FIRST], SIZE, [boxAbove({ x: 200, y: 220 }, SIZE)])).toBeNull();
    expect(clearSpot([], SIZE, [])).toBeNull();
  });
});
