// Joined land, bridges and sandbars on the chart. `chart` is the chart's corner in the sea.

import { RAMPS } from "../art/palette.ts";
import type { Pixels } from "../art/pixels.ts";
import { joinLand, NECK_BLEND } from "../island/coast.ts";
import type { Grid } from "../island/grid.ts";
import { NECK_REACH, neckLand, OPEN_WATER, type Neck } from "../island/neck.ts";
import { boundsOf, distanceToLine, resample, widened, type Point } from "../island/paths.ts";
import { beachWidth, PATH_HALF_WIDTH, type Soil } from "../island/terrain.ts";
import { sandbarColor } from "../links/sandbar.ts";
import { CHART_SCALE, chartSoilColor, inlandAt } from "./chart-soil.ts";

const { wood } = RAMPS;

/** What ties islands together. Lines are in art pixels, bridges and sandbars from shore to shore. */
export interface ChartCrossings {
  readonly necks: readonly Neck[];
  readonly bridges: readonly (readonly Point[])[];
  readonly sandbars: readonly (readonly Point[])[];
}

/** Visits every chart pixel near a line, with its middle in the sea's art pixels. */
function forEachCellNear(
  line: readonly Point[],
  reach: number,
  chart: Point,
  visit: (x: number, y: number, at: Point) => void,
): void {
  const { left, top, right, bottom } = widened(boundsOf(line), reach);
  const half = CHART_SCALE >> 1;
  const start = (from: number, corner: number): number => Math.floor((from - corner) / CHART_SCALE);
  for (let y = start(top, chart.y); y <= start(bottom, chart.y); y++) {
    for (let x = start(left, chart.x); x <= start(right, chart.x); x++) {
      visit(x, y, {
        x: x * CHART_SCALE + chart.x + half,
        y: y * CHART_SCALE + chart.y + half,
      });
    }
  }
}

export function raiseNeck(land: Grid, neck: Neck, chart: Point): void {
  const heightOf = neckLand(neck);
  forEachCellNear(neck.road, NECK_REACH, chart, (x, y, at) => {
    const i = y * land.width + x;
    land.cells[i] = joinLand(land.cells[i] ?? OPEN_WATER, heightOf(at.x, at.y), NECK_BLEND);
  });
}

export function paintNeck(
  ground: Pixels,
  shore: Grid,
  { road, isOvergrown }: Neck,
  chart: Point,
): void {
  const grain = { x: 0, y: 0, shift: 0 };
  const inland = (x: number, y: number): number => inlandAt(shore, x - chart.x, y - chart.y);
  const soil: Soil = {
    shore: { at: inland },
    path: { at: (x, y) => distanceToLine(x, y, road) - PATH_HALF_WIDTH },
    isGrass: (x, y) => inland(x, y) > beachWidth(x, y, grain),
    grainAt: () => grain,
    isNeck: () => true,
  };
  forEachCellNear(road, NECK_REACH, chart, (x, y, at) => {
    if (inland(at.x, at.y) > 0) ground.set(x, y, chartSoilColor(soil, isOvergrown, at, x, y));
  });
}

const SANDBAR_HALF_WIDTH = 4.5;

export function paintSandbar(
  ground: Pixels,
  shore: Grid,
  line: readonly Point[],
  chart: Point,
): void {
  forEachCellNear(line, SANDBAR_HALF_WIDTH * CHART_SCALE, chart, (x, y, at) => {
    if (shore.at(x, y) > 0) return;
    const inside = SANDBAR_HALF_WIDTH - distanceToLine(at.x, at.y, line) / CHART_SCALE;
    ground.set(x, y, sandbarColor(inside, x, y));
  });
}

export function paintBridge(ground: Pixels, line: readonly Point[], chart: Point): void {
  const points = resample(line, CHART_SCALE / 2).map(({ x, y }) => ({
    x: Math.floor((x - chart.x) / CHART_SCALE),
    y: Math.floor((y - chart.y) / CHART_SCALE),
  }));
  for (const { x, y } of points) ground.set(x, y + 1, wood[0]).set(x + 1, y + 1, wood[0]);
  for (const { x, y } of points) {
    ground
      .set(x, y - 1, wood[3])
      .set(x, y, wood[2])
      .set(x + 1, y, wood[2]);
  }
}
