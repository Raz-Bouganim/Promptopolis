import { blend, RAMPS, type Color } from "../art/palette.ts";
import type { Grid } from "../island/grid.ts";
import { smoothNoise } from "../island/noise.ts";
import type { Point } from "../island/paths.ts";
import type { Soil } from "../island/terrain.ts";

/** Art pixels to one chart pixel. */
export const CHART_SCALE = 9;

const { grass, oldGrass, sand, dirt } = RAMPS;

/** Art pixels to the shore, from a point counted from the chart's corner. */
export function inlandAt(shore: Grid, x: number, y: number): number {
  return CHART_SCALE * (shore.at(x / CHART_SCALE - 0.5, y / CHART_SCALE - 0.5) - 0.5);
}

/** The color of a chart pixel of land, whose middle is at a point of the soil. */
export function chartSoilColor(
  soil: Soil,
  isOvergrown: boolean,
  { x, y }: Point,
  column: number,
  row: number,
): Color {
  const greens = isOvergrown ? oldGrass : grass;
  const below = y + CHART_SCALE;
  if (soil.path.at(x, y) < 1) return dirt[2];
  if (!soil.isGrass(x, y)) return sand[soil.shore.at(x, below) > 0 ? 2 : 1];
  if (!soil.isGrass(x, below)) return greens[1];
  const isBright = smoothNoise(column / 8, row / 6, 41) > 0.64;
  return isBright ? blend(greens[2], greens[3], 0.5) : greens[2];
}
