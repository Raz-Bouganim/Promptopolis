import { landOf } from "./coast.ts";
import type { IslandLayout } from "./layout.ts";
import type { Point } from "./paths.ts";
import { pierOf } from "./terrain.ts";

/** From the pier, nearest first. The one at -24 lies against it. */
const DOCKS: readonly number[] = [-24, -54];
/** From the pier, nearest first. Your own ship lies in the gap. */
const MOORINGS: readonly number[] = [-94, 100, -124, 130, -154, 160, 190];
const ROWS = 3;
const ROW_GAP = 32;
/** Half a boat's length, and the water it needs behind it. */
const HULL: Point = { x: 13, y: 12 };
/** How far from the pier's height to look for the shore. */
const SEARCH = { from: -50, to: 110 };

/** Where boats with work to review lie, by their waterline, in the order they fill up. */
export function docksOf(layout: IslandLayout): readonly Point[] {
  return spotsIn(layout, DOCKS);
}

/** Where the other tasks' boats lie, likewise. */
export function mooringsOf(layout: IslandLayout): readonly Point[] {
  return spotsIn(layout, MOORINGS);
}

function spotsIn(layout: IslandLayout, columns: readonly number[]): readonly Point[] {
  const pier = pierOf(layout);
  const land = landOf(layout);
  const isAfloat = ({ x, y }: Point): boolean =>
    [-HULL.x, 0, HULL.x].every((dx) => [0, HULL.y].every((dy) => land(x + dx, y - dy) < 0));
  const isInPicture = ({ x, y }: Point): boolean =>
    x > HULL.x && x < layout.width - HULL.x && y < layout.height;

  const firstRow = columns.flatMap((dx) => {
    const x = pier.x + dx;
    // From the sea inward, so a bay or a lake behind the coast isn't taken for open water.
    let y = pier.y + SEARCH.to;
    if (!isAfloat({ x, y })) return [];
    while (y > pier.y + SEARCH.from && isAfloat({ x, y: y - 2 })) y -= 2;
    return [{ x, y: Math.max(y, pier.y) + 4 }];
  });
  return Array.from({ length: ROWS }, (_, row) =>
    firstRow.map(({ x, y }) => ({ x, y: y + row * ROW_GAP })),
  )
    .flat()
    .filter(isInPicture)
    .filter(isAfloat);
}
