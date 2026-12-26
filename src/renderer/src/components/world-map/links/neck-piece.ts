// The land between two islands' pictures, so one unbroken strip shows between them.

import { RAMPS } from "../art/palette.ts";
import { Pixels, type Bitmap } from "../art/pixels.ts";
import { shoreAround } from "../island/coast.ts";
import { Grid } from "../island/grid.ts";
import { soilColor } from "../island/ground.ts";
import { NECK_REACH, neckLand, type Neck } from "../island/neck.ts";
import { boundsOf, resample, widened, type Point, type Rect } from "../island/paths.ts";
import { SHALLOWS_REACH } from "../island/shore-distance.ts";
import { grassTest, layPath, OFF_PATH, type Grain, type Soil } from "../island/terrain.ts";

export interface NeckPiece {
  /** Its top left corner in the sea. */
  readonly origin: Point;
  readonly ground: Bitmap;
  readonly shore: Grid;
}

export function drawNeckPiece(neck: Neck, { left, top, right, bottom }: Rect): NeckPiece {
  const origin = { x: left, y: top };
  const size = { width: right - left, height: bottom - top };
  const land = neckLand(neck);
  const shore = shoreAround((x, y) => land(x + left, y + top), size);
  const path = new Grid(size.width, size.height, OFF_PATH);
  layPath(
    path,
    neck.road.map(({ x, y }) => ({ x: x - left, y: y - top })),
  );
  const grain: Grain = { ...origin, shift: 0 };
  const grainAt = (): Grain => grain;
  const soil: Soil = {
    shore,
    path,
    grainAt,
    isNeck: () => true,
    isGrass: grassTest(shore, grainAt),
  };
  const greens = neck.isOvergrown ? RAMPS.oldGrass : RAMPS.grass;
  const ground = new Pixels(size.width, size.height);
  for (let y = 0; y < size.height; y++) {
    for (let x = 0; x < size.width; x++) {
      if (shore.at(x, y) > 0) ground.set(x, y, soilColor(soil, greens, x, y));
    }
  }
  return { origin, ground, shore };
}

/** What the neck and its shallows cover outside two islands' pictures, and a bit under them. */
export function gapBetween(a: Rect, b: Rect, { road }: Neck): Rect {
  const reach = NECK_REACH + SHALLOWS_REACH;
  // Around a point deeper inside a picture than this, that picture shows everything.
  const isShown = (p: Point): boolean => [a, b].some((r) => isWithin(p, widened(r, -reach)));
  const area = widened(boundsOf(resample(road, 8).filter((p) => !isShown(p))), reach);
  return {
    left: Math.floor(area.left),
    top: Math.floor(area.top),
    right: Math.ceil(area.right),
    bottom: Math.ceil(area.bottom),
  };
}

function isWithin({ x, y }: Point, { left, top, right, bottom }: Rect): boolean {
  return x >= left && x <= right && y >= top && y <= bottom;
}
