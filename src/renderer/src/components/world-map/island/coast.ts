import { Grid } from "./grid.ts";
import type { IslandLayout } from "./layout.ts";
import { smoothNoise } from "./noise.ts";
import { shoreDistance } from "./shore-distance.ts";

const OPEN_WATER = -200;

/** Beyond this the coastline can't reach. */
const COAST_REACH = 90;

/** How square the island is: 2 would be an ellipse. */
const SQUARENESS = 2.6;

/** Distance to the shore for an island with a wandering coast and firm ground under each place. */
export function drawCoast({ seed, width, height, center, radius, places }: IslandLayout): Grid {
  const land = new Grid(width, height, OPEN_WATER);
  // Whole steps, so that islands differ but noise stays aligned to pixels.
  const shift = seed % 9973;

  land.update(center, { x: radius.x + COAST_REACH, y: radius.y + COAST_REACH }, (value, x, y) => {
    const drift = (salt: number): number => smoothNoise(x / 104 + shift, y / 104, salt) - 0.5;
    const ripple = (salt: number): number => smoothNoise(x / 26 + shift, y / 26, salt) - 0.5;
    const dx = x - center.x + drift(1) * 96 + ripple(2) * 16;
    const dy = y - center.y + drift(5) * 80 + ripple(6) * 14;
    const reach = (Math.abs(dx) / radius.x) ** SQUARENESS + (Math.abs(dy) / radius.y) ** SQUARENESS;
    return Math.max(value, (1 - reach ** (1 / SQUARENESS)) * radius.y);
  });

  for (const place of Object.values(places)) {
    land.update(place, { x: 80, y: 70 }, (value, x, y) => {
      const reach = Math.hypot((x - place.x) / 62, (y - place.y + 4) / 40);
      const ground = (1 - reach) * 40 + (smoothNoise(x / 18 + shift, y / 18, 8) - 0.5) * 8;
      return joinLand(value, ground, 22);
    });
  }

  return shoreDistance(inPixelPairs(land));
}

/** Blends two pieces of land where they meet instead of leaving a crease. */
function joinLand(a: number, b: number, softness: number): number {
  const overlap = Math.max(softness - Math.abs(a - b), 0) / softness;
  return Math.max(a, b) + overlap * overlap * softness * 0.25;
}

/** Steps the coast on a 2-pixel grid, so its corners read as drawn and not as cut. */
function inPixelPairs(land: Grid): Grid {
  const stepped = new Grid(land.width, land.height);
  for (let y = 0; y < land.height; y++) {
    for (let x = 0; x < land.width; x++) {
      stepped.cells[y * land.width + x] = land.at(x - (x % 2), y - (y % 2));
    }
  }
  return stepped;
}
