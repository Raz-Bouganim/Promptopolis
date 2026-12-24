import type { Bitmap } from "../art/pixels.ts";
import type { Grid } from "./grid.ts";
import { paintGround, paintPier } from "./ground.ts";
import { islandLayout, type IslandLayout } from "./layout.ts";
import { placeScenery } from "./scenery.ts";
import { shadeGround } from "./shade.ts";
import { shapeTerrain } from "./terrain.ts";
import type { Thing } from "./thing.ts";

/** Plain data, so a worker can send it. */
export interface Island {
  readonly layout: IslandLayout;
  /** The bare land with paths and shade. Clear where there is water. */
  readonly ground: Bitmap;
  /** Pixels to the shore: positive on land. */
  readonly shore: Pick<Grid, "width" | "height" | "cells">;
  readonly things: readonly Thing[];
}

/** Draws a project's island. Takes a few tenths of a second, so it runs in a worker. */
export function drawIsland(project: string, isOvergrown: boolean): Island {
  const layout = islandLayout(project);
  const terrain = shapeTerrain(layout);
  const things = placeScenery(layout, terrain, isOvergrown);
  const ground = paintGround(layout, terrain, isOvergrown);
  shadeGround(ground, things);
  paintPier(ground, terrain.pier);
  return { layout, ground, shore: terrain.shore, things };
}
