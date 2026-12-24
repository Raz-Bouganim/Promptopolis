import type { Pixels } from "../art/pixels.ts";
import type { Grid } from "./grid.ts";
import { paintGround, paintPier } from "./ground.ts";
import { islandLayout, type IslandLayout } from "./layout.ts";
import { placeScenery } from "./scenery.ts";
import { shadeGround } from "./shade.ts";
import { shapeTerrain } from "./terrain.ts";
import type { Thing } from "./thing.ts";

export interface Island {
  readonly layout: IslandLayout;
  /** The bare land with paths and shade. Clear where there is water. */
  readonly ground: Pixels;
  /** Pixels to the shore: positive on land. */
  readonly shore: Grid;
  readonly things: readonly Thing[];
}

/** Draws a project's island. Slow (tens of milliseconds or more), so keep the result. */
export function drawIsland(project: string, isOvergrown: boolean): Island {
  const layout = islandLayout(project);
  const terrain = shapeTerrain(layout);
  const things = placeScenery(layout, terrain, isOvergrown);
  const ground = paintGround(layout, terrain, isOvergrown);
  shadeGround(ground, things);
  paintPier(ground, terrain.pier);
  return { layout, ground, shore: terrain.shore, things };
}
