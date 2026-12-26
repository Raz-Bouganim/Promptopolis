// The way from one island's camp to another's, in sea pixels. Pure.

import type { Location } from "../../../../../core/events.ts";
import { curveThrough, lengthOf, resample, type Point } from "../island/paths.ts";

/** What a road needs to know about an island. */
export interface Landfall {
  readonly center: Point;
  readonly radius: Point;
  readonly places: Readonly<Record<Location, Point>>;
  /** The land end of the pier. */
  readonly pier: Point;
}

interface Box {
  readonly left: number;
  readonly right: number;
  readonly above: number;
  readonly below: number;
}

/** Ground a road would cut through, from the place. */
const BUILDING: Box = { left: 46, right: 46, above: 30, below: 26 };
/** The pier and the ship beside it. */
const DOCK: Box = { left: 60, right: 116, above: 16, below: 116 };

/** Degrees off the straight way at which a road may reach the shore. */
const TURNS = [0, -14, 14, -28, 28, -42, 42, -56, 56];
/** How far the middle of a road on the island bends aside, in pixels. */
const BENDS = [0, -40, 40, -80, 80];

const BLOCKED_COST = 60;
/** Open water between the shore and a sea route's first point. */
const OFFSHORE = 95;

/** From camp to shore, on the side that faces `toward`. */
export function roadToShore({ center, radius, places, pier }: Landfall, toward: Point): Point[] {
  const camp = places.hall;
  const blocked: readonly (readonly [Point, Box])[] = [
    [places.library, BUILDING],
    [places.forge, BUILDING],
    [places.gym, BUILDING],
    [places.center, BUILDING],
    [pier, DOCK],
  ];
  const isBlocked = (p: Point): boolean => blocked.some(([at, box]) => isInside(p, at, box));
  const straight = Math.atan2((toward.y - center.y) / radius.y, (toward.x - center.x) / radius.x);

  const options = TURNS.flatMap((turn) => {
    const angle = straight + (turn * Math.PI) / 180;
    const shore = {
      x: center.x + Math.cos(angle) * radius.x,
      y: center.y + Math.sin(angle) * radius.y,
    };
    return BENDS.map((bend) => {
      const length = Math.hypot(shore.x - camp.x, shore.y - camp.y);
      const middle = {
        x: (camp.x + shore.x) / 2 - ((shore.y - camp.y) / length) * bend,
        y: (camp.y + shore.y) / 2 + ((shore.x - camp.x) / length) * bend,
      };
      const line = curveThrough([camp, middle, shore, toward]);
      const cost = lengthOf(line) + line.filter(isBlocked).length * BLOCKED_COST;
      return { corners: [camp, middle, shore], cost };
    });
  });
  return options.reduce((best, option) => (option.cost < best.cost ? option : best)).corners;
}

export function landRoad(a: Landfall, b: Landfall): Point[] {
  return curveThrough([...roadToShore(a, b.center), ...roadToShore(b, a.center).reverse()]);
}

/** @param route - the way over open water between two points */
export function seaRoad(
  a: Landfall,
  b: Landfall,
  route: (from: Point, to: Point) => readonly Point[],
): Point[] {
  const start = roadToShore(a, b.center);
  const end = roadToShore(b, a.center);
  const way = route(offshore(a, start.at(-1)!), offshore(b, end.at(-1)!));
  return [
    ...curveThrough([...start, way[0]!]),
    ...way.slice(1, -1),
    ...curveThrough([way.at(-1)!, ...end.reverse()]),
  ];
}

function offshore({ center }: Landfall, shore: Point): Point {
  const length = Math.hypot(shore.x - center.x, shore.y - center.y);
  const share = 1 + OFFSHORE / length;
  return {
    x: center.x + (shore.x - center.x) * share,
    y: center.y + (shore.y - center.y) * share,
  };
}

function isInside({ x, y }: Point, at: Point, { left, right, above, below }: Box): boolean {
  return x > at.x - left && x < at.x + right && y > at.y - above && y < at.y + below;
}

/** The part of a road over water, from the last land at one end to the first at the other. */
export function overWater(line: readonly Point[], isLand: (p: Point) => boolean): Point[] {
  const fine = resample(line, 3);
  const first = fine.findIndex((p) => !isLand(p));
  const last = fine.map(isLand).lastIndexOf(false);
  // One more point at each end, so it reaches the beach.
  return first === -1 ? [] : fine.slice(Math.max(0, first - 2), last + 3);
}
