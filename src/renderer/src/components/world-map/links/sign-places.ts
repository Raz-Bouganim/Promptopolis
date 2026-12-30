// Where each island's sign goes on the canvas, in CSS pixels. Pure.

import { widened, type Point } from "../island/paths.ts";
import { boxAbove, firstFree, wholeOn, type Room, type Size } from "./clear-spot.ts";

/** An island whose sign is in view. */
export interface SignedIsland {
  readonly project: string;
  /** The middle of its top, clear of what stands there. */
  readonly over: Point;
  /** The middle of its bottom, clear of the pier. */
  readonly below: Point;
  /** Half the width of the island. */
  readonly reach: number;
  readonly sign: Size;
}

/** A bridge or sandbar, as points close together. */
export interface CrossingInView {
  readonly from: string;
  readonly to: string;
  readonly points: readonly Point[];
}

/** Water between a sign and a crossing, so they don't look tied together. */
const CROSSING_GAP = 6;

/** How far a sign may slide aside, the nearest first. */
const SLIDES = [12, 24, 36, 48, 60, 72].flatMap((by) => [by, -by]);

/**
 * Over its island when nothing is in the way there, or else the first free spot of `spotsFor`.
 * A sign on a crossing between two others would make its island look joined to them, so that
 * is the last resort. A sign without a free place is left out.
 */
export function signPlaces(
  islands: readonly SignedIsland[],
  crossings: readonly CrossingInView[],
  { canvas, taken }: Room,
): Map<string, Point> {
  const places = new Map<string, Point>();
  const boxes = [...taken];
  const room = { canvas, taken: boxes };
  const put = ({ project, sign }: SignedIsland, spot: Point): void => {
    places.set(project, spot);
    boxes.push(boxAbove(spot, sign));
  };

  const isMisleading = ({ project, sign }: SignedIsland, spot: Point): boolean => {
    const { left, top, right, bottom } = widened(boxAbove(spot, sign), CROSSING_GAP);
    return crossings.some(
      ({ from, to, points }) =>
        from !== project &&
        to !== project &&
        points.some(({ x, y }) => x > left && x < right && y > top && y < bottom),
    );
  };

  // A sign that has to move must not take the place of one that doesn't.
  const moved = islands.filter((island) => {
    const { over, sign } = island;
    const { x, y } = wholeOn(canvas, over, sign);
    const isAtHome = x === over.x && y === over.y && !isMisleading(island, over);
    if (!isAtHome || !firstFree([over], sign, room)) return true;
    put(island, over);
    return false;
  });

  for (const island of moved) {
    const spots = spotsFor(island);
    const honest = spots.filter(
      (spot) => !isMisleading(island, wholeOn(canvas, spot, island.sign)),
    );
    const spot = firstFree([...honest, ...spots], island.sign, room);
    if (spot) put(island, spot);
  }
  return places;
}

/** Clear of the island first, then on its top or bottom. */
function spotsFor({ over, below, reach, sign }: SignedIsland): Point[] {
  const down = ({ x, y }: Point, by: number): Point => ({ x, y: y + by });
  const middles = [over, down(below, sign.height)];
  // At least a quarter of the sign stays in line with its island.
  const slides = SLIDES.filter((by) => Math.abs(by) <= reach + sign.width / 4);
  const aside = middles.flatMap(({ x, y }) => slides.map((by) => ({ x: x + by, y })));
  const half = Math.round(sign.height / 2);
  return [
    ...middles,
    ...aside,
    down(over, half),
    down(over, sign.height),
    down(below, half),
    below,
  ];
}
