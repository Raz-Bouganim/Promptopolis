import { describe, expect, it } from "vitest";
import { boxAbove } from "../links/clear-spot.ts";
import { signPlaces, type CrossingInView, type SignedIsland } from "../links/sign-places.ts";

const canvas = { width: 600, height: 500 };
const sign = { width: 100, height: 40 };
const open = { canvas, taken: [] };

/** An island 100 pixels high and 80 wide. */
const islandAt = (project: string, x: number, top: number): SignedIsland => ({
  project,
  over: { x, y: top },
  below: { x, y: top + 100 },
  reach: 40,
  sign,
});

const crossing = (from: string, to: string, y: number): CrossingInView => ({
  from,
  to,
  points: Array.from({ length: 200 }, (_, i) => ({ x: i * 3, y })),
});

describe("signPlaces", () => {
  const island = islandAt("shop", 300, 200);

  it("puts a sign over its island", () => {
    expect(signPlaces([island], [], open).get("shop")).toEqual({ x: 300, y: 200 });
  });

  it("goes below the island instead of covering a crossing between two others", () => {
    const places = signPlaces([island], [crossing("site", "api", 180)], open);
    expect(places.get("shop")).toEqual({ x: 300, y: 340 });
  });

  it("keeps some water between the sign and that crossing", () => {
    const places = signPlaces([island], [crossing("site", "api", 203)], open);
    expect(places.get("shop")).toEqual({ x: 300, y: 340 });
  });

  it("may cover a crossing of its own island", () => {
    const places = signPlaces([island], [crossing("shop", "api", 180)], open);
    expect(places.get("shop")).toEqual({ x: 300, y: 200 });
  });

  it("rather covers a bit of its own island than a crossing", () => {
    const both = [crossing("site", "api", 180), crossing("site", "docs", 320)];
    expect(signPlaces([island], both, open).get("shop")).toEqual({ x: 300, y: 240 });
  });

  it("stays over the island when there are crossings everywhere", () => {
    const all = Array.from({ length: 50 }, (_, i) => crossing("site", "api", i * 10));
    expect(signPlaces([island], all, open).get("shop")).toEqual({ x: 300, y: 200 });
  });

  it("slides aside when it would cover a crossing and the place below is taken", () => {
    const crossed = { from: "site", to: "api", points: [{ x: 270, y: 180 }] };
    const taken = [boxAbove({ x: 300, y: 340 }, { width: 200, height: 40 })];
    const places = signPlaces([island], [crossed], { canvas, taken });
    expect(places.get("shop")).toEqual({ x: 336, y: 200 });
  });

  it("goes below the island, not on it, when the map's buttons are over it", () => {
    const taken = [boxAbove({ x: 300, y: 190 }, sign)];
    const places = signPlaces([island], [], { canvas, taken });
    expect(places.get("shop")).toEqual({ x: 300, y: 340 });
  });

  it("stays whole at the edge of the map", () => {
    expect(signPlaces([islandAt("shop", 580, 200)], [], open).get("shop")).toEqual({
      x: 544,
      y: 200,
    });
  });

  it("never pushes away a sign that is over its own island", () => {
    const atEdge = islandAt("edge", 10, 200);
    const inside = islandAt("inside", 120, 200);
    const places = signPlaces([atEdge, inside], [], open);
    expect(places.get("inside")).toEqual({ x: 120, y: 200 });
    expect(places.get("edge")).toEqual({ x: 56, y: 340 });
  });
});
