import { Grid } from "./grid.ts";

const FAR = 1e9;

/** Water further from the shore than this looks the same everywhere. */
export const SHALLOWS_REACH = 64;

/** Pixels to the shore: positive on land, negative in the water. */
export function shoreDistance(land: Grid): Grid {
  const inland = distanceWhere(land, (value) => value > 0);
  const offshore = distanceWhere(land, (value) => value <= 0);
  const result = new Grid(land.width, land.height);
  for (let i = 0; i < result.cells.length; i++) {
    result.cells[i] = (land.cells[i] ?? 0) > 0 ? (inland.cells[i] ?? 0) : -(offshore.cells[i] ?? 0);
  }
  return result;
}

/** Exact distance from each cell inside to the nearest cell outside, one axis at a time. */
function distanceWhere(land: Grid, isInside: (value: number) => boolean): Grid {
  const { width, height } = land;
  const squared = new Grid(width, height);
  for (let i = 0; i < squared.cells.length; i++) {
    squared.cells[i] = isInside(land.cells[i] ?? 0) ? FAR : 0;
  }
  for (let x = 0; x < width; x++) spreadAlong(squared.cells, x, width, height);
  for (let y = 0; y < height; y++) spreadAlong(squared.cells, y * width, 1, width);
  for (let i = 0; i < squared.cells.length; i++) {
    squared.cells[i] = Math.sqrt(squared.cells[i] ?? 0);
  }
  return squared;
}

/** Felzenszwalb and Huttenlocher's lower envelope of parabolas over one row or column. */
function spreadAlong(cells: Float32Array, start: number, stride: number, count: number): void {
  const heights = new Float64Array(count);
  for (let i = 0; i < count; i++) heights[i] = cells[start + i * stride] ?? 0;
  const peaks = new Int32Array(count);
  const bounds = new Float64Array(count + 1);
  let last = 0;
  bounds[0] = -FAR;
  bounds[1] = FAR;

  for (let q = 1; q < count; q++) {
    let crossing = crossingOf(heights, peaks[last] ?? 0, q);
    while (last > 0 && crossing <= (bounds[last] ?? 0)) {
      last--;
      crossing = crossingOf(heights, peaks[last] ?? 0, q);
    }
    last++;
    peaks[last] = q;
    bounds[last] = crossing;
    bounds[last + 1] = FAR;
  }

  let k = 0;
  for (let q = 0; q < count; q++) {
    while ((bounds[k + 1] ?? FAR) < q) k++;
    const peak = peaks[k] ?? 0;
    cells[start + q * stride] = (q - peak) * (q - peak) + (heights[peak] ?? 0);
  }
}

function crossingOf(heights: Float64Array, p: number, q: number): number {
  return ((heights[q] ?? 0) + q * q - (heights[p] ?? 0) - p * p) / (2 * q - 2 * p);
}
