import type { PlacedBoat } from "../boat-sprites.ts";
import type { Fleet } from "../fleet.ts";
import type { IslandLayout } from "../island/layout.ts";
import { pierOf } from "../island/terrain.ts";
import { CHART_SCALE } from "./chart-soil.ts";

const BOATS_IN_ROW = 5;
/** In chart pixels. */
const GAP = { x: 9, y: 9 };
/** From the pier, to the side where your ship doesn't lie. */
const FIRST = { x: -4, y: 5 };

/** The boats on the chart, in the island's own art pixels. They lie wider apart than close up. */
export function chartedBoats({
  fleet,
  layout,
}: {
  readonly fleet: Fleet;
  readonly layout: IslandLayout;
}): PlacedBoat[] {
  if (fleet.boats.length === 0) return [];
  const pier = pierOf(layout);
  const coast = Math.max(pier.y, layout.center.y + layout.radius.y);
  return fleet.boats.map((boat) => ({
    boat,
    at: {
      x: pier.x + (FIRST.x - (boat.slot % BOATS_IN_ROW) * GAP.x) * CHART_SCALE,
      y: coast + (FIRST.y + Math.floor(boat.slot / BOATS_IN_ROW) * GAP.y) * CHART_SCALE,
    },
  }));
}
