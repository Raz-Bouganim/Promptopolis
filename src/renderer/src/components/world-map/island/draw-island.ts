import type { Bitmap } from "../art/pixels.ts";
import type { Grid } from "./grid.ts";
import { paintGround, paintPier } from "./ground.ts";
import { islandLayout, type IslandLayout, type IslandLinks, NO_LINKS } from "./layout.ts";
import type { IslandLook } from "./look.ts";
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
export function drawIsland(look: IslandLook, links: IslandLinks = NO_LINKS): Island {
  const { stage } = look;
  const layout = { ...islandLayout(look), ...links };
  const terrain = shapeTerrain(layout, stage);
  const things = placeScenery(layout, terrain, stage);
  const ground = paintGround(layout, terrain, stage);
  shadeGround(ground, things);
  paintPier(ground, terrain.pier);
  return { layout, ground, shore: terrain.shore, things };
}
