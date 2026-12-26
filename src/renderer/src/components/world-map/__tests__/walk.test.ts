import { describe, expect, it } from "vitest";
import type { Location } from "../../../../../core/events.ts";
import { islandLayout } from "../island/layout.ts";
import { advance, freeSlot, standAt, standingSpot, walkTo, type Walker } from "../walk.ts";

const layout = islandLayout({ project: "/code/api", size: "medium" });
const PLACES: readonly Location[] = ["library", "forge", "gym", "center", "hall"];

function walkFor(walker: Walker, seconds: number): Walker {
  let current = walker;
  for (let passed = 0; passed < seconds; passed += 1 / 60) current = advance(current, 1 / 60);
  return current;
}

describe("walkTo", () => {
  const trips = PLACES.flatMap((from) => PLACES.map((to) => [from, to] as const)).filter(
    ([from, to]) => from !== to,
  );

  it.each(trips)("gets from %s to %s in time", (from, to) => {
    const walker = walkTo(layout, standAt(layout, from, 0), to, 0);
    const arrived = walkFor(walker, 2.7);
    expect(arrived.route).toEqual([]);
    expect(arrived.position).toEqual(standingSpot(layout, to, 0));
  });

  it("walks around the campfire", () => {
    const fire = { x: layout.places.hall.x, y: layout.places.hall.y + 6 };
    let walker = walkTo(layout, standAt(layout, "library", 0), "center", 0);
    let closest = Infinity;
    while (walker.route.length > 0) {
      walker = advance(walker, 1 / 60);
      const { x, y } = walker.position;
      closest = Math.min(closest, Math.hypot((x - fire.x) / 21, (y - fire.y) / 16));
    }
    expect(closest).toBeGreaterThan(0.85);
  });

  it("changes course from where it is", () => {
    const halfway = walkFor(walkTo(layout, standAt(layout, "library", 0), "gym", 0), 1);
    const turned = walkTo(layout, halfway, "forge", 0);
    const next = advance(turned, 1 / 60);
    const step = Math.hypot(
      next.position.x - halfway.position.x,
      next.position.y - halfway.position.y,
    );
    expect(step).toBeLessThan(10);
    expect(walkFor(turned, 2.7).position).toEqual(standingSpot(layout, "forge", 0));
  });
});

describe("freeSlot", () => {
  it("fills the first gap at the place", () => {
    const others = [
      standAt(layout, "gym", 0),
      standAt(layout, "gym", 2),
      standAt(layout, "hall", 1),
    ];
    expect(freeSlot("gym", others)).toBe(1);
    expect(freeSlot("forge", others)).toBe(0);
  });

  it("gives every agent its own spot", () => {
    const spots = Array.from({ length: 9 }, (_, slot) => standingSpot(layout, "forge", slot));
    expect(new Set(spots.map(({ x, y }) => `${x},${y}`)).size).toBe(9);
  });
});
