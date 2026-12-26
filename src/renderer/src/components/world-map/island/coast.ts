import { Grid } from "./grid.ts";
import type { IslandLayout } from "./layout.ts";
import { neckLand, OPEN_WATER } from "./neck.ts";
import { smoothNoise } from "./noise.ts";
import { SHALLOWS_REACH, shoreDistance } from "./shore-distance.ts";

/** Beyond this the coastline can't reach. */
const COAST_REACH = 90;

/** How square the island is: 2 would be an ellipse. */
const SQUARENESS = 2.6;

/** How softly an island and the land to another one run into each other. */
export const NECK_BLEND = 30;

const FIRM_GROUND = { x: 80, y: 70 };

/** Above 0 on land. Only the sign is exact: it isn't a distance. */
export type Land = (x: number, y: number) => number;

/** A wandering coast, with firm ground under each place, without the land to other islands. */
export function ownLandOf({ seed, center, radius, places }: IslandLayout): Land {
  // Whole steps, so that islands differ but noise stays aligned to pixels.
  const shift = seed % 9973;

  const heightOf = (x: number, y: number): number => {
    const isNear =
      Math.abs(x - center.x) <= radius.x + COAST_REACH &&
      Math.abs(y - center.y) <= radius.y + COAST_REACH;
    if (!isNear) return OPEN_WATER;
    const drift = (salt: number): number => smoothNoise(x / 104 + shift, y / 104, salt) - 0.5;
    const ripple = (salt: number): number => smoothNoise(x / 26 + shift, y / 26, salt) - 0.5;
    const dx = x - center.x + drift(1) * 96 + ripple(2) * 16;
    const dy = y - center.y + drift(5) * 80 + ripple(6) * 14;
    const reach = (Math.abs(dx) / radius.x) ** SQUARENESS + (Math.abs(dy) / radius.y) ** SQUARENESS;
    return Math.max(OPEN_WATER, (1 - reach ** (1 / SQUARENESS)) * radius.y);
  };

  return (x, y) => {
    let height = heightOf(x, y);
    for (const place of Object.values(places)) {
      const dx = x - place.x;
      const dy = y - place.y;
      if (Math.abs(dx) > FIRM_GROUND.x || Math.abs(dy) > FIRM_GROUND.y) continue;
      const reach = Math.hypot(dx / 62, (dy + 4) / 40);
      const ground = (1 - reach) * 40 + (smoothNoise(x / 18 + shift, y / 18, 8) - 0.5) * 8;
      height = joinLand(height, ground, 22);
    }
    return height;
  };
}

/** The island with the land that joins it to others. */
export function landOf(layout: IslandLayout): Land {
  const own = ownLandOf(layout);
  const { origin } = layout;
  const necks = layout.necks.map(neckLand);
  return (x, y) =>
    necks.reduce(
      (height, neck) => joinLand(height, neck(x + origin.x, y + origin.y), NECK_BLEND),
      own(x, y),
    );
}

/** Steps the coast on a 2-pixel grid, so its corners read as drawn and not as cut. */
export function steppedLand(layout: IslandLayout): Land {
  const land = ownLandOf(layout);
  return (x, y) => land(x - (x % 2), y - (y % 2));
}

/** Distance to the shore for every pixel. */
export function drawCoast(layout: IslandLayout): Grid {
  return shoreAround(landOf(layout), layout);
}

/** Looks past the picture's edge, because land may go on there. */
export function shoreAround(
  land: Land,
  { width, height }: { readonly width: number; readonly height: number },
): Grid {
  const even = (size: number): number => size + (size % 2) + SHALLOWS_REACH * 2;
  const wide = new Grid(even(width), even(height));
  for (let y = 0; y < wide.height; y += 2) {
    for (let x = 0; x < wide.width; x += 2) {
      const value = land(x - SHALLOWS_REACH, y - SHALLOWS_REACH);
      for (const i of [y * wide.width + x, y * wide.width + x + 1]) {
        wide.cells[i] = value;
        wide.cells[i + wide.width] = value;
      }
    }
  }
  return shoreDistance(wide).cut(SHALLOWS_REACH, SHALLOWS_REACH, width, height);
}

/** Blends two pieces of land where they meet instead of leaving a crease. */
export function joinLand(a: number, b: number, softness: number): number {
  const overlap = Math.max(softness - Math.abs(a - b), 0) / softness;
  return Math.max(a, b) + overlap * overlap * softness * 0.25;
}
