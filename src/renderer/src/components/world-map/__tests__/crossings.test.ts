import { describe, expect, it } from "vitest";
import type { FoundLink, ProjectPair } from "../../../../../core/links.ts";
import type { ProjectSize } from "../../../../../core/project-size.ts";
import { landOf } from "../island/coast.ts";
import { islandLayout } from "../island/layout.ts";
import { neckLand } from "../island/neck.ts";
import { resample, type Point, type Rect } from "../island/paths.ts";
import { pierOf } from "../island/terrain.ts";
import { crossingsOf } from "../links/crossings.ts";
import { plotCrossings, type CrossingEnd, type Crossings } from "../links/plot-crossings.ts";
import { areBerthsAdjacent, berthSpot } from "../sea/geography.ts";
import { seaRoute } from "../sea/voyage.ts";

const none = new Set<string>();
const kinds = (
  joined: readonly ProjectPair[],
  { libraries = none, isNear = true } = {},
): string[] => crossingsOf({ joined, suggested: [], libraries }, () => isNear).map((c) => c.kind);

describe("crossingsOf", () => {
  it("raises land between neighbors and builds bridges further out", () => {
    expect(kinds([["a", "b"]])).toEqual(["land"]);
    expect(kinds([["a", "b"]], { isNear: false })).toEqual(["bridge"]);
  });

  it("closes a ring with a bridge, so ships can get in", () => {
    const ring: ProjectPair[] = [
      ["a", "b"],
      ["b", "c"],
      ["a", "c"],
    ];
    expect(kinds(ring)).toEqual(["land", "land", "bridge"]);
  });

  it("keeps a library on an island of its own", () => {
    expect(kinds([["a", "b"]], { libraries: new Set(["b"]) })).toEqual(["bridge"]);
  });
});

const BERTHS = 19;
const project = (berth: number): string => `/code/p${berth}`;

function endAt(berth: number, size: ProjectSize = "large"): CrossingEnd {
  const look = { project: project(berth), size, stage: "tended" } as const;
  const layout = islandLayout(look);
  const center = berthSpot(berth);
  const origin = { x: center.x - layout.center.x, y: center.y - layout.center.y };
  const picture = {
    left: origin.x,
    top: origin.y,
    right: origin.x + layout.width,
    bottom: origin.y + layout.height,
  };
  return {
    project: look.project,
    berth,
    look,
    layout,
    center,
    radius: layout.radius,
    origin,
    picture,
  };
}

const neighbors: [number, number][] = Array.from({ length: BERTHS }, (_, a) => a).flatMap((a) =>
  Array.from({ length: BERTHS }, (_, b) => b)
    .filter((b) => a < b && areBerthsAdjacent(a, b))
    .map((b): [number, number] => [a, b]),
);

function join(ends: readonly CrossingEnd[], ...pairs: [number, number][]): Crossings {
  const joined = pairs.map(([a, b]): ProjectPair => [project(a), project(b)]);
  return plotCrossings(ends, { joined, suggested: [], libraries: none });
}

const isWithin = ({ x, y }: Point, { left, top, right, bottom }: Rect): boolean =>
  x >= left && x <= right && y >= top && y <= bottom;

describe("joined land", () => {
  const pairs = neighbors.flatMap(([a, b]) =>
    (["small", "large"] as const).map((size) => ({ a, b, size })),
  );

  it.each(pairs)("shows whole between berths $a and $b, $size", ({ a, b, size }) => {
    const ends = [endAt(a, size), endAt(b, size)];
    const [neck] = join(ends, [a, b]).necks;
    const isLand = neckLand(neck!);
    const pictures = [...ends.map((e) => e.picture), neck!.gap];
    const { left, right, top, bottom } = neck!.gap;
    const missed: Point[] = [];
    for (let x = left - 200; x < right + 200; x += 4) {
      for (let y = top - 200; y < bottom + 200; y += 4) {
        const p = { x, y };
        if (isLand(x, y) > 0 && !pictures.some((picture) => isWithin(p, picture))) missed.push(p);
      }
    }
    expect(missed).toEqual([]);
  });

  it.each(pairs)("keeps off buildings and docks from $a to $b, $size", ({ a, b, size }) => {
    const ends = [endAt(a, size), endAt(b, size)];
    const [neck] = join(ends, [a, b]).necks;
    const isLand = neckLand(neck!);
    for (const { layout, origin } of ends) {
      const own = landOf(layout);
      const isSea = ({ x, y }: Point): boolean => own(x - origin.x, y - origin.y) <= 0;
      const pier = pierOf(layout);
      const ship = { x: pier.x + origin.x + 42, y: pier.y + origin.y + 30 };
      expect(isSea(ship) && isLand(ship.x, ship.y) > 0).toBe(false);
      const { library, forge, gym, center } = layout.places;
      for (const { x, y } of [library, forge, gym, center]) {
        const at = { x: x + origin.x, y: y + origin.y };
        const nearest = resample(neck!.road, 4).map((p) => Math.hypot(p.x - at.x, p.y - at.y));
        expect(Math.min(...nearest)).toBeGreaterThan(18);
      }
    }
  });
});

describe("bridges", () => {
  it("go around the islands in between", () => {
    const ends = Array.from({ length: 9 }, (_, berth) => endAt(berth));
    const far = neighborsApart(9);
    const { bridges } = join(ends, ...far);
    expect(bridges).toHaveLength(far.length);
    bridges.forEach(({ line }, i) => {
      const others = ends.filter((e) => !far[i]!.includes(e.berth));
      const crossed = others.filter(({ layout, origin }) => {
        const isLand = landOf(layout);
        return line.some(({ x, y }) => isLand(x - origin.x, y - origin.y) > 0);
      });
      expect(crossed.map((e) => e.project)).toEqual([]);
    });
  });
});

describe("a suggested link", () => {
  it("shows a sandbar over water only, and changes no island", () => {
    const ends = [endAt(0), endAt(1)];
    const suggested: FoundLink[] = [{ from: project(0), to: project(1), reason: "uses" }];
    const { sandbars, linksOf, necks } = plotCrossings(ends, {
      joined: [],
      suggested,
      libraries: none,
    });
    expect(necks).toEqual([]);
    expect(sandbars).toHaveLength(1);
    expect(sandbars[0]!.line.length).toBeGreaterThan(5);
    expect([...linksOf.values()].flatMap((l) => [...l.necks, ...l.roads])).toEqual([]);
  });
});

it("leaves every harbor within reach of every other", () => {
  const ends = Array.from({ length: 9 }, (_, berth) => endAt(berth));
  const { reefs } = join(ends, ...neighbors.filter(([a, b]) => a < 9 && b < 9));
  const moorings = ends.map(({ layout, origin }) => {
    const pier = pierOf(layout);
    return { x: origin.x + pier.x + 42, y: origin.y + pier.y + 30 };
  });
  const cutOff = moorings.slice(1).filter((to) => {
    return seaRoute(moorings[0]!, to, [...ends, ...reefs]).length === 2;
  });
  expect(cutOff).toEqual([]);
});

/** Pairs with at least one island between them. */
function neighborsApart(count: number): [number, number][] {
  const all: [number, number][] = [];
  for (let a = 0; a < count; a++) {
    for (let b = a + 1; b < count; b += 3) if (!areBerthsAdjacent(a, b)) all.push([a, b]);
  }
  return all.slice(0, 6);
}
