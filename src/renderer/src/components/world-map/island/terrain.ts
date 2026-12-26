import { drawCoast, ownLandOf, steppedLand } from "./coast.ts";
import { Grid, type Field } from "./grid.ts";
import type { IslandLayout } from "./layout.ts";
import type { Stage } from "./look.ts";
import { smoothNoise } from "./noise.ts";
import { distanceToSegment, type Point } from "./paths.ts";

export const PATH_HALF_WIDTH = 5;
export const OFF_PATH = 99;
const PATH_REACH = 30;

/** Where to read the noise that makes the ground look natural. */
export interface Grain extends Point {
  readonly shift: number;
}

/** What the ground is made of at each point. */
export interface Soil {
  /** Pixels to the shore: positive on land. */
  readonly shore: Field;
  /** Pixels to the edge of the nearest path: negative on it, 99 far from any. */
  readonly path: Field;
  isGrass(x: number, y: number): boolean;
  grainAt(x: number, y: number): Grain;
  /** Whether it is on the land to another island. */
  isNeck(x: number, y: number): boolean;
}

export interface Terrain extends Soil {
  /** The land end of the pier. */
  readonly pier: Point;
}

export function shapeTerrain(
  layout: IslandLayout,
  stage: Stage,
): Terrain & { readonly shore: Grid } {
  const shore = drawCoast(layout);
  const pier = pierOf(layout);
  const path = new Grid(layout.width, layout.height, OFF_PATH);
  for (const line of pathLines(layout, stage, pier)) layPath(path, line);
  const isNeck = rememberedOn(shore, neckTest(layout));
  const grainAt = grainOf(layout, isNeck);
  if (stage === "bare") keepRoadsOnNecks(path, isNeck);
  return { shore, path, pier, isNeck, grainAt, isGrass: grassTest(shore, grainAt) };
}

/** A road to a bare island ends where the island begins: there is no camp to go to. */
function keepRoadsOnNecks({ width, cells }: Grid, isNeck: Soil["isNeck"]): void {
  for (let i = 0; i < cells.length; i++) {
    if (!isNeck(i % width, Math.floor(i / width))) cells[i] = OFF_PATH;
  }
}

/** Works a slow test out once for each pixel of land. */
function rememberedOn({ width, height, cells }: Grid, test: Soil["isNeck"]): Soil["isNeck"] {
  const answers = new Uint8Array(cells.length);
  for (let i = 0; i < cells.length; i++) {
    if ((cells[i] ?? 0) > 0 && test(i % width, Math.floor(i / width))) answers[i] = 1;
  }
  return (x, y) => x >= 0 && y >= 0 && x < width && y < height && answers[y * width + x] === 1;
}

/** Whether a point of the island is on the land that joins it to another. */
export function neckTest(layout: IslandLayout): Soil["isNeck"] {
  if (layout.necks.length === 0) return () => false;
  const own = ownLandOf(layout);
  return (x, y) => own(x, y) <= 0;
}

/** Land between islands reads its noise by its place in the sea, so its pieces match. */
export function grainOf({ seed, origin }: IslandLayout, isNeck: Soil["isNeck"]): Soil["grainAt"] {
  const own = { x: 0, y: 0, shift: seed % 9973 };
  const sea = { ...origin, shift: 0 };
  return (x, y) => (isNeck(x, y) ? sea : own);
}

export function grassTest(shore: Grid, grainAt: Soil["grainAt"]): Soil["isGrass"] {
  const grass = drawGrass(shore, grainAt);
  return (x, y) => grass.at(x, y) > 0;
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

/** Every path on the island, the one to the pier included. A bare island has only roads to others. */
export function pathLines(
  { places, paths, roads, origin }: IslandLayout,
  stage: Stage,
  pier: Point,
): (readonly Point[])[] {
  const toOwn = ({ x, y }: Point): Point => ({ x: x - origin.x, y: y - origin.y });
  const away = roads.map((road) => road.map(toOwn));
  if (stage === "bare") return away;
  const landing = { x: places.center.x - 10, y: places.center.y + 10 };
  const middle = { x: pier.x, y: (landing.y + pier.y) / 2 };
  return [...Object.values(paths), [landing, middle, pier], ...away];
}

/** How far the beach reaches inland; it is uneven. */
export function beachWidth(x: number, y: number, grain: Grain): number {
  return 11 + (smoothNoise((x + grain.x) / 30 + grain.shift, (y + grain.y) / 30, 21) - 0.5) * 12;
}

/** Positive where grass grows. */
function drawGrass(shore: Grid, grainAt: Soil["grainAt"]): Grid {
  const grass = new Grid(shore.width, shore.height);
  for (let y = 0; y < shore.height; y++) {
    for (let x = 0; x < shore.width; x++) {
      const inland = shore.at(x, y);
      if (inland > 0) grass.cells[y * shore.width + x] = inland - beachWidth(x, y, grainAt(x, y));
    }
  }
  return grass;
}

export function layPath(path: Grid, line: readonly Point[]): void {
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
