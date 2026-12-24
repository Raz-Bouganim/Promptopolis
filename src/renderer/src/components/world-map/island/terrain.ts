import { drawCoast } from "./coast.ts";
import { Grid } from "./grid.ts";
import type { IslandLayout } from "./layout.ts";
import { smoothNoise } from "./noise.ts";
import { distanceToSegment, type Point } from "./paths.ts";

const PATH_HALF_WIDTH = 5;
const OFF_PATH = 99;
const PATH_REACH = 30;

export interface Terrain {
  /** Pixels to the shore: positive on land. */
  readonly shore: Grid;
  /** Pixels to the edge of the nearest path: negative on it, 99 far from any. */
  readonly path: Grid;
  /** The land end of the pier. */
  readonly pier: Point;
  isGrass(x: number, y: number): boolean;
}

export function shapeTerrain(layout: IslandLayout): Terrain {
  const shore = drawCoast(layout);
  const { center: harbor } = layout.places;
  const landing = { x: harbor.x - 10, y: harbor.y + 10 };
  const pier = findPier(shore, { x: harbor.x - 16, y: harbor.y + 8 });

  const path = new Grid(layout.width, layout.height, OFF_PATH);
  const middle = { x: pier.x, y: (landing.y + pier.y) / 2 };
  for (const line of [...Object.values(layout.paths), [landing, middle, pier]]) {
    drawPath(path, line);
  }

  const grass = drawGrass(shore, layout.seed % 9973);
  return {
    shore,
    path,
    pier,
    isGrass: (x, y) => grass.at(x, y) > 0,
  };
}

/** Positive where grass grows: inland of a beach of uneven width. */
function drawGrass(shore: Grid, shift: number): Grid {
  const grass = new Grid(shore.width, shore.height);
  for (let y = 0; y < shore.height; y++) {
    for (let x = 0; x < shore.width; x++) {
      const inland = shore.at(x, y);
      if (inland <= 0) continue;
      const beach = 11 + (smoothNoise(x / 30 + shift, y / 30, 21) - 0.5) * 12;
      grass.cells[y * shore.width + x] = inland - beach;
    }
  }
  return grass;
}

function findPier(shore: Grid, { x, y }: Point): Point {
  let row = y;
  while (shore.at(x, row) > 0 && row < shore.height - 50) row++;
  return { x, y: row };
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
