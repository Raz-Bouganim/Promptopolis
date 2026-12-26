// The land between two islands' pictures, so the gap shows one unbroken strip.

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

/** The sea between two islands' pictures that the neck and its shallows cross. */
export function gapBetween(a: Rect, b: Rect, { road }: Neck): Rect {
  const left = Math.min(a.right, b.right);
  const right = Math.max(a.left, b.left);
  const top = Math.min(a.bottom, b.bottom);
  const bottom = Math.max(a.top, b.top);
  const isSideways = right - left >= bottom - top;
  // Close enough together that the narrowest gap has some.
  const inGap = resample(road, 2).filter(({ x, y }) =>
    isSideways ? x >= left && x <= right : y >= top && y <= bottom,
  );
  const across = widened(boundsOf(inGap), NECK_REACH + SHALLOWS_REACH);
  return isSideways
    ? { left, right, top: Math.floor(across.top), bottom: Math.ceil(across.bottom) }
    : { top, bottom, left: Math.floor(across.left), right: Math.ceil(across.right) };
}
