import { describe, expect, it } from "vitest";
import { islandLayout } from "../island/layout.ts";
import { lengthOf, type Point } from "../island/paths.ts";
import { berthSpot } from "../sea/geography.ts";
import { pointAlong, seaRoute } from "../sea/voyage.ts";

/** The picture of the largest island. */
const PICTURE = islandLayout({ project: "/code/api", size: "large" });

describe("berthSpot", () => {
  it("never lets two islands touch", () => {
    const spots = Array.from({ length: 60 }, (_, berth) => berthSpot(berth));
    spots.forEach((a, i) => {
      for (const b of spots.slice(i + 1)) {
        const isApart =
          Math.abs(a.x - b.x) >= PICTURE.width || Math.abs(a.y - b.y) >= PICTURE.height;
        expect(isApart).toBe(true);
      }
    });
  });

  it("keeps an island in place however many others there are", () => {
    const first = berthSpot(3);
    berthSpot(500);
    expect(berthSpot(3)).toEqual(first);
  });
});

describe("seaRoute", () => {
  const from = { x: 0, y: 0 };
  const to = { x: 1200, y: 0 };

  it("goes from mooring to mooring", () => {
    const route = seaRoute(from, to, []);
    expect(route[0]).toEqual(from);
    expect(route.at(-1)).toEqual(to);
    expect(lengthOf(route)).toBeLessThan(1250);
  });

  it("sails around an island in the way", () => {
    const island = { center: { x: 600, y: 10 }, radius: { x: 200, y: 150 } };
    const isAshore = ({ x, y }: Point): boolean =>
      ((x - island.center.x) / 200) ** 2 + ((y - island.center.y) / 150) ** 2 < 1;
    const route = seaRoute(from, to, [island]);
    expect(route.filter(isAshore)).toEqual([]);
  });

  it("goes straight when no way is found", () => {
    const wall = { center: { x: 1200, y: 0 }, radius: { x: 600, y: 90_000 } };
    expect(seaRoute({ x: 0, y: 0 }, { x: 3000, y: 0 }, [wall])).toHaveLength(2);
  });
});

describe("pointAlong", () => {
  it("measures by distance, not by corner", () => {
    const route = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 30 },
    ];
    expect(pointAlong(route, 0.5)).toEqual({ x: 10, y: 10 });
    expect(pointAlong(route, 1)).toEqual({ x: 10, y: 30 });
  });
});
