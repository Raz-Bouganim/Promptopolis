import { RAMPS, type Ramp, type RampName } from "../art/palette.ts";
import type { Pixels } from "../art/pixels.ts";
import { bush, palmTree, pineTree, rock, roundTree, smallTree } from "../art/plants.ts";
import type { IslandLayout, Woodland } from "./layout.ts";
import { hash, smoothNoise } from "./noise.ts";
import type { Point } from "./paths.ts";
import type { Terrain } from "./terrain.ts";
import { standing, type Picture, type Thing } from "./thing.ts";

/** Ground that plants keep clear of. */
interface KeepClear extends Point {
  readonly side: number;
  readonly above: number;
  readonly below: number;
}

function groundInUse({ places }: IslandLayout, { pier }: Terrain): KeepClear[] {
  return [
    { ...places.library, side: 54, above: 92, below: 30 },
    { ...places.forge, side: 54, above: 92, below: 28 },
    { ...places.gym, side: 56, above: 100, below: 30 },
    { ...places.center, side: 54, above: 112, below: 30 },
    { ...places.hall, side: 50, above: 64, below: 36 },
    { x: pier.x, y: pier.y - 6, side: 20, above: 20, below: 40 },
  ];
}

interface Species {
  readonly name: string;
  readonly draw: (variant: number, leaves: Ramp) => Pixels;
  readonly leaves: RampName;
  /** How common it is beside the others. */
  readonly weight: number;
}

const SPECIES: Readonly<Record<Woodland | "overgrown", readonly [Species, ...Species[]]>> = {
  leaf: [
    { name: "round", draw: roundTree, leaves: "leaf", weight: 5 },
    { name: "small", draw: smallTree, leaves: "leaf", weight: 2 },
  ],
  pine: [
    { name: "pine", draw: pineTree, leaves: "pine", weight: 6 },
    { name: "small", draw: smallTree, leaves: "dark", weight: 1 },
  ],
  palm: [
    { name: "palm", draw: palmTree, leaves: "palm", weight: 5 },
    { name: "small", draw: smallTree, leaves: "leaf", weight: 1 },
  ],
  bloom: [
    { name: "round", draw: roundTree, leaves: "bloom", weight: 3 },
    { name: "round", draw: roundTree, leaves: "leaf", weight: 1.6 },
    { name: "small", draw: smallTree, leaves: "bloom", weight: 1 },
  ],
  gold: [
    { name: "round", draw: roundTree, leaves: "gold", weight: 4 },
    { name: "pine", draw: pineTree, leaves: "pine", weight: 1.4 },
    { name: "small", draw: smallTree, leaves: "gold", weight: 1 },
  ],
  overgrown: [
    { name: "round", draw: roundTree, leaves: "dark", weight: 5 },
    { name: "pine", draw: pineTree, leaves: "pine", weight: 2 },
  ],
};

function pickSpecies(options: readonly [Species, ...Species[]], roll: number): Species {
  let left = roll * options.reduce((sum, s) => sum + s.weight, 0);
  return options.find((s) => (left -= s.weight) < 0) ?? options[0];
}

/** One spot where something may grow. */
interface Plot extends Point {
  readonly shore: number;
  /** 0-1, always the same for this spot and `salt`. */
  readonly roll: (salt: number) => number;
  /** Whether nothing else needs the ground within `room` pixels. */
  readonly isClear: (room: number) => boolean;
}

/** Trees stand in groves with open meadow between them, and none near the middle. */
export function growPlants(
  layout: IslandLayout,
  terrain: Terrain,
  isOvergrown: boolean,
  picture: Picture,
): Thing[] {
  const shift = layout.seed % 9973;
  const taken = groundInUse(layout, terrain);
  const plants: Thing[] = [];
  for (let row = 0; row < layout.height; row += 21) {
    for (let column = 0; column < layout.width; column += 25) {
      const roll = (salt: number): number => hash(column + shift, row, salt);
      const x = column + Math.trunc(roll(70) * 13);
      const y = row + Math.trunc(roll(71) * 11);
      const shore = terrain.shore.at(x, y);
      if (shore < 5 || terrain.path.at(x, y) < 18) continue;
      const isClear = (room: number): boolean => taken.every((t) => isOutside(t, x, y, room));
      const plot: Plot = { x, y, shore, roll, isClear };
      const sprite = terrain.isGrass(x, y)
        ? (treeAt(plot, layout, isOvergrown, picture) ?? shrubAt(plot, isOvergrown, picture))
        : beachPlantAt(plot, layout.woodland, picture);
      if (sprite) plants.push(standing(sprite, x, y));
    }
  }
  return plants;
}

function isOutside(taken: KeepClear, x: number, y: number, room: number): boolean {
  return (
    Math.abs(x - taken.x) >= taken.side + room ||
    y <= taken.y - taken.above - room ||
    y >= taken.y + taken.below + room
  );
}

function beachPlantAt(plot: Plot, woodland: Woodland, picture: Picture): Pixels | null {
  const { shore, roll } = plot;
  if (shore >= 13 || !plot.isClear(6)) return null;
  if (woodland === "palm" && roll(72) < 0.3) {
    const variant = Math.trunc(roll(74) * 2);
    return picture(`palm-palm-${variant}`, () => palmTree(variant));
  }
  return roll(72) > 0.93 ? picture("rock-0", () => rock(0)) : null;
}

function treeAt(
  plot: Plot,
  { seed, center, radius, woodland }: IslandLayout,
  isOvergrown: boolean,
  picture: Picture,
): Pixels | null {
  const { x, y, roll } = plot;
  const shift = seed % 9973;
  const across = (x - center.x) / radius.x;
  const down = (y - center.y) / radius.y;
  const grove =
    smoothNoise(x / 64 + shift, y / 54, 71) +
    (down < -0.5 ? 0.1 : 0) -
    (Math.hypot(across, down) < 0.58 ? 0.2 : 0);
  const isGrove = grove > (isOvergrown ? 0.6 : 0.735);
  if (plot.shore <= 19 || !isGrove || !plot.isClear(9) || roll(72) >= 0.75) return null;
  const { name, leaves, draw } = pickSpecies(
    SPECIES[isOvergrown ? "overgrown" : woodland],
    roll(73),
  );
  const variant = Math.trunc(roll(74) * 2);
  return picture(`${name}-${leaves}-${variant}`, () => draw(variant, RAMPS[leaves]));
}

function shrubAt(plot: Plot, isOvergrown: boolean, picture: Picture): Pixels | null {
  const { roll } = plot;
  if (plot.shore < 17 || !plot.isClear(1)) return null;
  if (roll(76) < 0.035) {
    const flower = roll(77) > 0.5 ? RAMPS.pink[3] : undefined;
    const leaves = isOvergrown ? RAMPS.dark : RAMPS.leaf;
    return picture(flower ? "bush-flower" : "bush", () => bush(leaves, flower));
  }
  if (roll(76) <= 0.98) return null;
  const size = roll(77) > 0.5 ? 1 : 0;
  return picture(`rock-${size}`, () => rock(size));
}
