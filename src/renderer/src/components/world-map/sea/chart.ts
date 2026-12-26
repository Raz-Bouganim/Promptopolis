// The whole sea as one small drawing: every island at a ninth of its size. Without Pixi.

import {
  miniForge,
  miniLibrary,
  miniLighthouse,
  miniTarget,
  miniTent,
  miniTree,
} from "../art/minis.ts";
import { blend, RAMPS, type Color } from "../art/palette.ts";
import { Pixels, type Bitmap } from "../art/pixels.ts";
import { landOf } from "../island/coast.ts";
import { Grid } from "../island/grid.ts";
import type { IslandLayout } from "../island/layout.ts";
import type { IslandLook, Stage } from "../island/look.ts";
import { smoothNoise } from "../island/noise.ts";
import { distanceToSegment, type Point } from "../island/paths.ts";
import { growPlants, type Plant, type Tree } from "../island/plants.ts";
import { shoreDistance } from "../island/shore-distance.ts";
import { beachWidth, PATH_HALF_WIDTH, pathLines, pierOf, type Terrain } from "../island/terrain.ts";

/** Art pixels to one chart pixel. */
export const CHART_SCALE = 9;

/** Open water kept around the outermost islands, in chart pixels. */
const MARGIN = 10;

const { grass, oldGrass, sand, dirt, wood } = RAMPS;

export interface ChartIsland {
  readonly layout: IslandLayout;
  /** The top left corner of its picture in the sea. */
  readonly origin: Point;
  readonly look: Pick<IslandLook, "stage">;
}

/** Sizes and distances are in chart pixels, `origin` is in art pixels. */
export interface Chart {
  readonly origin: Point;
  readonly ground: Bitmap;
  /** Positive on land. */
  readonly shore: Grid;
}

export function drawChart(islands: readonly ChartIsland[]): Chart {
  const left = Math.min(...islands.map((i) => i.origin.x));
  const top = Math.min(...islands.map((i) => i.origin.y));
  const right = Math.max(...islands.map((i) => i.origin.x + i.layout.width));
  const bottom = Math.max(...islands.map((i) => i.origin.y + i.layout.height));
  const column = Math.floor(left / CHART_SCALE) - MARGIN;
  const row = Math.floor(top / CHART_SCALE) - MARGIN;
  const width = Math.ceil(right / CHART_SCALE) + MARGIN - column;
  const height = Math.ceil(bottom / CHART_SCALE) + MARGIN - row;
  const origin = { x: column * CHART_SCALE, y: row * CHART_SCALE };

  const land = new Grid(width, height, -1);
  const plots = islands.map((island) => new Plot(island, origin));
  for (const plot of plots) {
    const isLand = landOf(plot.layout);
    plot.forEachCell((x, y, at) => {
      land.cells[y * width + x] = isLand(at.x, at.y);
    });
  }
  const shore = shoreDistance(land);
  const ground = new Pixels(width, height);
  for (const plot of plots) drawChartIsland(ground, shore, plot);
  return { origin, ground, shore };
}

/** One island's part of the chart. */
class Plot {
  readonly layout: IslandLayout;
  readonly stage: Stage;
  /** The chart's corner, in the island's own art pixels. */
  readonly corner: Point;

  constructor({ layout, origin, look }: ChartIsland, chart: Point) {
    this.layout = layout;
    this.stage = look.stage;
    this.corner = { x: chart.x - origin.x, y: chart.y - origin.y };
  }

  toChart({ x, y }: Point): Point {
    return {
      x: Math.round((x - this.corner.x) / CHART_SCALE),
      y: Math.round((y - this.corner.y) / CHART_SCALE),
    };
  }

  /** Visits every chart pixel of the island, with its middle in the island's art pixels. */
  forEachCell(visit: (x: number, y: number, at: Point) => void): void {
    const start = this.toChart({ x: 0, y: 0 });
    const end = this.toChart({ x: this.layout.width, y: this.layout.height });
    const half = CHART_SCALE >> 1;
    for (let y = start.y; y < end.y; y++) {
      for (let x = start.x; x < end.x; x++) {
        visit(x, y, {
          x: x * CHART_SCALE + this.corner.x + half,
          y: y * CHART_SCALE + this.corner.y + half,
        });
      }
    }
  }
}

function drawChartIsland(ground: Pixels, shore: Grid, plot: Plot): void {
  const terrain = roughTerrain(shore, plot);
  paintLand(ground, terrain, plot);
  const places = plot.stage === "bare" ? [] : miniPlaces(plot);
  const minis = [...places, ...miniTrees(terrain, plot, places)];
  minis.sort((a, b) => a.y - b.y);
  for (const { picture, x, y } of minis) {
    ground.stamp(picture, x - (picture.width >> 1), y - picture.height + 1);
  }
}

/** The island's terrain, read from the chart: close enough to put the same trees on it. */
function roughTerrain(shore: Grid, { layout, stage, corner }: Plot): Terrain {
  const pier = pierOf(layout);
  const lines = pathLines(layout, stage, pier);
  const inland = (x: number, y: number): number =>
    CHART_SCALE *
    (shore.at((x - corner.x) / CHART_SCALE - 0.5, (y - corner.y) / CHART_SCALE - 0.5) - 0.5);
  const toPath = (x: number, y: number): number => {
    let nearest = Infinity;
    for (const line of lines) {
      for (let i = 1; i < line.length; i++) {
        nearest = Math.min(nearest, distanceToSegment(x, y, line[i - 1]!, line[i]!));
      }
    }
    return nearest - PATH_HALF_WIDTH;
  };
  return {
    pier,
    shore: { at: inland },
    path: { at: toPath },
    isGrass: (x, y) => inland(x, y) > beachWidth(x, y, layout.seed),
  };
}

function paintLand(ground: Pixels, terrain: Terrain, plot: Plot): void {
  const greens = plot.stage === "overgrown" ? oldGrass : grass;
  const colorAt = ({ x, y }: Point, column: number, row: number): Color => {
    const below = y + CHART_SCALE;
    if (terrain.path.at(x, y) < 1) return dirt[2];
    if (!terrain.isGrass(x, y)) return sand[terrain.shore.at(x, below) > 0 ? 2 : 1];
    if (!terrain.isGrass(x, below)) return greens[1];
    const isBright = smoothNoise(column / 8, row / 6, 41) > 0.64;
    return isBright ? blend(greens[2], greens[3], 0.5) : greens[2];
  };
  plot.forEachCell((x, y, at) => {
    if (terrain.shore.at(at.x, at.y) > 0) ground.set(x, y, colorAt(at, x, y));
  });

  if (plot.stage !== "bare") {
    const gym = plot.toChart(plot.layout.places.gym);
    ground.disc(gym.x, gym.y - 1, 5, sand[2], 2);
  }
  const pier = plot.toChart(terrain.pier);
  ground.rect(pier.x - 1, pier.y - 1, 3, 6, (x, y) => {
    if (y === 5) return wood[0];
    return wood[x === 2 ? 1 : y % 2 ? 2 : 3];
  });
}

interface Mini extends Point {
  readonly picture: Pixels;
}

function miniPlaces(plot: Plot): Mini[] {
  const { layout } = plot;
  const { library, forge, gym, center, hall } = layout.places;
  const roof = RAMPS[layout.roof];
  const at = (picture: Pixels, x: number, y: number): Mini => ({
    picture,
    ...plot.toChart({ x, y }),
  });
  return [
    at(miniLibrary(roof), library.x, library.y),
    at(miniForge(), forge.x, forge.y),
    at(miniLighthouse(roof), center.x, center.y),
    at(miniTarget(), gym.x - 6, gym.y),
    at(miniTent(RAMPS[layout.tent]), hall.x - 24, hall.y - 4),
  ];
}

/** Fewer than on the island itself, so they stay clear of each other and the buildings. */
function miniTrees(terrain: Terrain, plot: Plot, places: readonly Mini[]): Mini[] {
  const trees: Mini[] = [];
  for (const plant of growPlants(plot.layout, terrain, plot.stage)) {
    if (!isTree(plant)) continue;
    const { x, y } = plot.toChart(plant);
    const isCrowded =
      trees.some((t) => Math.abs(t.x - x) < 6 && Math.abs(t.y - y) < 4) ||
      places.some(({ picture, ...p }) => {
        const isBeside = Math.abs(p.x - x) >= picture.width / 2 + 5;
        return !isBeside && y > p.y - picture.height - 1 && y < p.y + 8;
      });
    if (!isCrowded) trees.push({ picture: miniTree(plant.kind, RAMPS[plant.leaves]), x, y });
  }
  return trees;
}

function isTree(plant: Plant): plant is Plant & { readonly kind: Tree } {
  return ["round", "small", "pine", "palm"].includes(plant.kind);
}
