import { drawCoast, steppedLand } from "./coast.ts";
import { Grid, type Field } from "./grid.ts";
import type { IslandLayout } from "./layout.ts";
import type { Stage } from "./look.ts";
import { smoothNoise } from "./noise.ts";
import { distanceToSegment, type Point } from "./paths.ts";

export const PATH_HALF_WIDTH = 5;
const OFF_PATH = 99;
const PATH_REACH = 30;

export interface Terrain {
  /** Pixels to the shore: positive on land. */
  readonly shore: Field;
  /** Pixels to the edge of the nearest path: negative on it, 99 far from any. */
  readonly path: Field;
  /** The land end of the pier. */
  readonly pier: Point;
  isGrass(x: number, y: number): boolean;
}

export function shapeTerrain(
  layout: IslandLayout,
  stage: Stage,
): Terrain & { readonly shore: Grid } {
  const shore = drawCoast(layout);
  const pier = pierOf(layout);
  const path = new Grid(layout.width, layout.height, OFF_PATH);
  for (const line of pathLines(layout, stage, pier)) drawPath(path, line);
  const grass = drawGrass(shore, layout.seed);
  return { shore, path, pier, isGrass: (x, y) => grass.at(x, y) > 0 };
}

/** Where the land ends in front of the harbor. */
export function pierOf(layout: IslandLayout): Point {
  const land = steppedLand(layout);
  const { center: harbor } = layout.places;
  const x = harbor.x - 16;
  let y = harbor.y + 8;
  while (land(x, y) > 0 && y < layout.height - 50) y++;
  return { x, y };
}

/** Every path on the island, the one to the pier included. A bare island has none. */
export function pathLines(
  { places, paths }: IslandLayout,
  stage: Stage,
  pier: Point,
): (readonly Point[])[] {
  if (stage === "bare") return [];
  const landing = { x: places.center.x - 10, y: places.center.y + 10 };
  const middle = { x: pier.x, y: (landing.y + pier.y) / 2 };
  return [...Object.values(paths), [landing, middle, pier]];
}

/** How far the beach reaches inland; it is uneven. */
export function beachWidth(x: number, y: number, seed: number): number {
  return 11 + (smoothNoise(x / 30 + (seed % 9973), y / 30, 21) - 0.5) * 12;
}

/** Positive where grass grows. */
function drawGrass(shore: Grid, seed: number): Grid {
  const grass = new Grid(shore.width, shore.height);
  for (let y = 0; y < shore.height; y++) {
    for (let x = 0; x < shore.width; x++) {
      const inland = shore.at(x, y);
      if (inland > 0) grass.cells[y * shore.width + x] = inland - beachWidth(x, y, seed);
    }
  }
  return grass;
}

function drawPath(path: Grid, line: readonly Point[]): void {
  line.forEach((b, i) => {
    const a = line[i - 1];
    if (!a) return;
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const reach = {
      x: Math.abs(a.x - b.x) / 2 + PATH_REACH,
      y: Math.abs(a.y - b.y) / 2 + PATH_REACH,
    };
    path.update(middle, reach, (value, x, y) =>
      Math.min(value, distanceToSegment(x, y, a, b) - PATH_HALF_WIDTH),
    );
  });
}
