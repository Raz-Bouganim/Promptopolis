import { describe, expect, it } from "vitest";
import type { Rect } from "../island/paths.ts";
import { boxAbove, clearSpot, type Room } from "../links/clear-spot.ts";

const SIZE = { width: 100, height: 40 };
const CANVAS = { width: 600, height: 500 };
const on = (...taken: Rect[]): Room => ({ canvas: CANVAS, taken });
const FIRST = { x: 200, y: 200 };
const SECOND = { x: 400, y: 200 };

describe("clearSpot", () => {
  it("takes the first point when nothing is there", () => {
    expect(clearSpot([FIRST, SECOND], SIZE, on())).toEqual(FIRST);
  });

  it("goes under the point when something is over it", () => {
    const taken = [boxAbove({ x: 230, y: 190 }, SIZE)];
    expect(clearSpot([FIRST, SECOND], SIZE, on(...taken))).toEqual({ x: 200, y: 240 });
  });

  it("goes on the point when there is only room between two others", () => {
    const taken = [boxAbove({ x: 200, y: 175 }, SIZE), boxAbove({ x: 200, y: 270 }, SIZE)];
    expect(clearSpot([FIRST, SECOND], SIZE, on(...taken))).toEqual({ x: 200, y: 220 });
  });

  it("goes to the next point when both sides are taken", () => {
    const taken = [boxAbove({ x: 200, y: 220 }, SIZE)];
    expect(clearSpot([FIRST, SECOND], SIZE, on(...taken))).toEqual(SECOND);
  });

  it("has no place when every point is taken or out of view", () => {
    expect(clearSpot([FIRST], SIZE, on(boxAbove({ x: 200, y: 220 }, SIZE)))).toBeNull();
    expect(clearSpot([], SIZE, on())).toBeNull();
  });

  it("keeps the label whole at the edges of the canvas", () => {
    expect(clearSpot([{ x: 590, y: 200 }], SIZE, on())).toEqual({ x: 544, y: 200 });
    expect(clearSpot([{ x: 10, y: 15 }], SIZE, on())).toEqual({ x: 56, y: 46 });
  });
});
