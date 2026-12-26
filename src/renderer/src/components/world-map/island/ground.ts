import type { Location } from "../../../../../core/events.ts";
import { blend, INK, RAMPS, type Color, type Ramp } from "../art/palette.ts";
import { Pixels } from "../art/pixels.ts";
import type { IslandLayout } from "./layout.ts";
import type { Stage } from "./look.ts";
import { hash, smoothNoise } from "./noise.ts";
import type { Point } from "./paths.ts";
import type { Soil, Terrain } from "./terrain.ts";

const { grass, oldGrass, sand, dirt, rock, wood } = RAMPS;

const PIER_LENGTH = 34;
const PIER_HALF_WIDTH = 9;
const DEEP_SHADE: Color = [16, 52, 84];

interface Floor {
  readonly radius: Point;
  readonly drop: number;
  /** How ragged its edge is. */
  readonly wear: number;
  paint(x: number, y: number, isEdge: boolean): Color;
}

const speck = (x: number, y: number, salt: number): number => hash(x >> 1, y >> 1, salt);

/** The worn or paved ground a place stands on; the library stands on grass. */
const FLOORS: Readonly<Partial<Record<Location, Floor>>> = {
  gym: {
    radius: { x: 38, y: 21 },
    drop: 0,
    wear: 0.34,
    paint: (x, y, isEdge) => sand[isEdge || speck(x, y, 9) > 0.97 ? 1 : 2],
  },
  forge: {
    radius: { x: 40, y: 15 },
    drop: 7,
    wear: 0.34,
    paint: (x, y) => dirt[speck(x, y, 9) > 0.94 ? 0 : 1],
  },
  hall: {
    radius: { x: 30, y: 18 },
    drop: 4,
    wear: 0.34,
    paint: (x, y) => dirt[speck(x, y, 9) > 0.96 ? 1 : 2],
  },
  center: { radius: { x: 42, y: 14 }, drop: 7, wear: 0, paint: paintPaving },
};

function paintPaving(x: number, y: number): Color {
  const row = Math.floor(y / 6);
  const along = x + (row % 2) * 6;
  if (y % 6 === 5 || along % 12 === 0) return rock[1];
  return rock[hash(row, Math.trunc(along / 12), 3) > 0.7 ? 3 : 2];
}

/** Paints the land itself. Water stays clear. */
export function paintGround(layout: IslandLayout, terrain: Terrain, stage: Stage): Pixels {
  const isOvergrown = stage === "overgrown";
  const floorAt = (x: number, y: number): Color | undefined =>
    stage === "bare" ? undefined : floorColor(layout, shift, x, y);
  const picture = new Pixels(layout.width, layout.height);
  const shift = layout.seed % 9973;
  const greens = isOvergrown ? oldGrass : grass;
  const isNeckOvergrown = layout.necks.every((neck) => neck.isOvergrown);
  const greensAt = (x: number, y: number): Ramp =>
    terrain.isNeck(x, y) && !isNeckOvergrown ? grass : greens;
  const isReclaimed = (x: number, y: number): boolean =>
    isOvergrown && !terrain.isNeck(x, y) && smoothNoise(x / 9 + shift, y / 9, 42) > 0.55;

  for (let y = 0; y < layout.height; y++) {
    for (let x = 0; x < layout.width; x++) {
      if (terrain.shore.at(x, y) <= 0) continue;
      const color = isReclaimed(x, y)
        ? wildColor(terrain, greensAt(x, y), x, y)
        : (floorAt(x, y) ?? soilColor(terrain, greensAt(x, y), x, y));
      picture.set(x, y, color);
    }
  }
  sowMeadow(picture, layout, terrain, greens, floorAt);
  return picture;
}

/** The color of the ground, with its paths. */
export function soilColor(soil: Soil, greens: Ramp, x: number, y: number): Color {
  const grain = soil.grainAt(x, y);
  const wear = smoothNoise((x + grain.x) / 6 + grain.shift, (y + grain.y) / 6, 44) - 0.5;
  const path = soil.path.at(x, y) + wear * 2.6;
  if (path >= 0) return wildColor(soil, greens, x, y);
  return dirt[path > -1.3 || speck(x, y, 47) > 0.955 ? 1 : 2];
}

function wildColor(soil: Soil, greens: Ramp, x: number, y: number): Color {
  return soil.isGrass(x, y) ? grassColor(soil, greens, x, y) : sandColor(soil, x, y);
}

function sandColor(terrain: Soil, x: number, y: number): Color {
  if (terrain.shore.at(x, y) < 3 || speck(x, y, 43) > 0.985) return sand[1];
  const grain = terrain.grainAt(x, y);
  const drift = smoothNoise((x + grain.x) / 16 + grain.shift, (y + grain.y) / 9, 45);
  return sand[drift > 0.7 ? 3 : 2];
}

function grassColor(terrain: Soil, greens: Ramp, x: number, y: number): Color {
  const isGrass = (dx: number, dy: number): boolean => terrain.isGrass(x + dx, y + dy);
  if (!isGrass(0, 1) || !isGrass(0, 2)) return greens[0];
  if (!isGrass(-1, 0) || !isGrass(1, 0) || !isGrass(0, -1)) return greens[1];
  const grain = terrain.grainAt(x, y);
  const isBright = smoothNoise((x + grain.x) / 38 + grain.shift, (y + grain.y) / 26, 41) > 0.62;
  return isBright ? blend(greens[2], greens[3], 0.55) : greens[2];
}

function floorColor(layout: IslandLayout, shift: number, x: number, y: number): Color | undefined {
  for (const [place, floor] of Object.entries(FLOORS) as [Location, Floor][]) {
    const spot = layout.places[place];
    const { radius, drop } = floor;
    const isFar = Math.abs(x - spot.x) > radius.x + 9 || Math.abs(y - spot.y - drop) > radius.y + 9;
    if (isFar) continue;
    const isInside = (dx: number, dy: number): boolean => {
      const px = x + dx;
      const py = y + dy;
      const reach =
        (Math.abs(px - spot.x) / radius.x) ** 2.4 +
        (Math.abs(py - spot.y - drop) / radius.y) ** 2.4;
      return reach < 1 + (smoothNoise(px / 9 + shift, py / 9, 48) - 0.5) * floor.wear;
    };
    if (!isInside(0, 0)) continue;
    return floor.paint(x, y, !isInside(0, 2) || !isInside(2, 0) || !isInside(-2, 0));
  }
  return undefined;
}

/** Tufts of grass and a few patches of flowers. */
function sowMeadow(
  p: Pixels,
  layout: IslandLayout,
  terrain: Terrain,
  greens: Ramp,
  floorAt: (x: number, y: number) => Color | undefined,
): void {
  const shift = layout.seed % 9973;
  const petals = [RAMPS.pink[3], RAMPS.gold[3], RAMPS.cream[3]];
  for (let row = 0; row < layout.height; row += 13) {
    for (let column = 0; column < layout.width; column += 15) {
      const roll = (salt: number): number => hash(column + shift, row, salt);
      const x = column + Math.trunc(roll(110) * 10);
      const y = row + Math.trunc(roll(111) * 9);
      const isOpen =
        terrain.isGrass(x, y) && terrain.shore.at(x, y) >= 16 && terrain.path.at(x, y) >= 4;
      if (!isOpen || floorAt(x, y)) continue;
      if (roll(112) < 0.11) {
        for (const [dx, dy] of [
          [0, 0],
          [2, 0],
          [4, 0],
          [1, 1],
          [3, 1],
        ] as const) {
          p.set(x + dx, y + dy, greens[1]);
        }
      } else if (roll(112) > 0.55 && smoothNoise(x / 40 + shift, y / 40, 120) > 0.74) {
        const petal = petals[(layout.seed + Math.trunc(x / 90)) % petals.length];
        p.set(x + 1, y, petal)
          .set(x, y + 1, petal)
          .set(x + 2, y + 1, petal);
        p.set(x + 1, y + 2, petal)
          .set(x + 1, y + 1, RAMPS.gold[2])
          .set(x + 1, y + 3, greens[1]);
      }
    }
  }
}

export function paintPier(p: Pixels, { x, y }: Point): void {
  for (let row = -5; row < PIER_LENGTH + 7; row++) {
    for (let column = -9; column <= 13; column++) {
      if (!p.isFilled(x + column, y + row)) p.set(x + column, y + row, DEEP_SHADE, 110);
    }
  }
  const left = x - PIER_HALF_WIDTH;
  const width = PIER_HALF_WIDTH * 2 + 1;
  const isSide = (i: number): boolean => i === 0 || i === width - 1;
  p.rect(left, y - 8, width, PIER_LENGTH + 8, (i, j) =>
    isSide(i) ? INK : wood[j % 5 === 4 ? 1 : i > 14 ? 2 : 3],
  );
  p.rect(left, y + PIER_LENGTH, width, 4, (i, j) => {
    if (j === 3 || isSide(i)) return INK;
    return wood[Math.abs(Math.abs(i - PIER_HALF_WIDTH) - 7) < 2 ? 0 : 1];
  });
}

export function pierPosts({ x, y }: Point): Point[] {
  return [4, PIER_LENGTH - 2].flatMap((dy) => [
    { x: x - PIER_HALF_WIDTH, y: y + dy },
    { x: x + PIER_HALF_WIDTH, y: y + dy },
  ]);
}
