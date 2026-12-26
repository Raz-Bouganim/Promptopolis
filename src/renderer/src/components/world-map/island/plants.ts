import { RAMPS, type Ramp, type RampName } from "../art/palette.ts";
import type { Pixels } from "../art/pixels.ts";
import { bush, palmTree, pineTree, rock, roundTree, smallTree } from "../art/plants.ts";
import type { IslandLayout, Woodland } from "./layout.ts";
import type { Stage } from "./look.ts";
import { hash, smoothNoise } from "./noise.ts";
import type { Point } from "./paths.ts";
import type { Terrain } from "./terrain.ts";

/** Ground that plants keep clear of. */
interface KeepClear extends Point {
  readonly side: number;
  readonly above: number;
  readonly below: number;
}

function groundInUse({ places }: IslandLayout, stage: Stage, { pier }: Terrain): KeepClear[] {
  const landing = { x: pier.x, y: pier.y - 6, side: 20, above: 20, below: 40 };
  if (stage === "bare") return [landing];
  return [
    { ...places.library, side: 54, above: 92, below: 30 },
    { ...places.forge, side: 54, above: 92, below: 28 },
    { ...places.gym, side: 56, above: 100, below: 30 },
    { ...places.center, side: 54, above: 112, below: 30 },
    { ...places.hall, side: 50, above: 64, below: 36 },
    landing,
  ];
}

export type Tree = "round" | "small" | "pine" | "palm";

/** Something that grows on the island, or a rock. */
export interface Plant extends Point {
  readonly kind: Tree | "bush" | "flowering bush" | "rock";
  readonly leaves: RampName;
  /** 0 or 1. */
  readonly variant: number;
}

type Look = Omit<Plant, keyof Point>;

const DRAWINGS: Readonly<Record<Plant["kind"], (variant: number, leaves: Ramp) => Pixels>> = {
  round: roundTree,
  small: smallTree,
  pine: pineTree,
  palm: palmTree,
  bush: (_, leaves) => bush(leaves),
  "flowering bush": (_, leaves) => bush(leaves, RAMPS.pink[3]),
  rock: (variant) => rock(variant === 0 ? 0 : 1),
};

export function drawPlant({ kind, leaves, variant }: Plant): Pixels {
  return DRAWINGS[kind](variant, RAMPS[leaves]);
}

interface Species {
  readonly kind: Tree;
  readonly leaves: RampName;
  /** How common it is beside the others. */
  readonly weight: number;
}

const SPECIES: Readonly<Record<Woodland | "overgrown", readonly [Species, ...Species[]]>> = {
  leaf: [
    { kind: "round", leaves: "leaf", weight: 5 },
    { kind: "small", leaves: "leaf", weight: 2 },
  ],
  pine: [
    { kind: "pine", leaves: "pine", weight: 6 },
    { kind: "small", leaves: "dark", weight: 1 },
  ],
  palm: [
    { kind: "palm", leaves: "palm", weight: 5 },
    { kind: "small", leaves: "leaf", weight: 1 },
  ],
  bloom: [
    { kind: "round", leaves: "bloom", weight: 3 },
    { kind: "round", leaves: "leaf", weight: 1.6 },
    { kind: "small", leaves: "bloom", weight: 1 },
  ],
  gold: [
    { kind: "round", leaves: "gold", weight: 4 },
    { kind: "pine", leaves: "pine", weight: 1.4 },
    { kind: "small", leaves: "gold", weight: 1 },
  ],
  overgrown: [
    { kind: "round", leaves: "dark", weight: 5 },
    { kind: "pine", leaves: "pine", weight: 2 },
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
export function growPlants(layout: IslandLayout, terrain: Terrain, stage: Stage): Plant[] {
  const shift = layout.seed % 9973;
  const isOvergrown = stage === "overgrown";
  const taken = groundInUse(layout, stage, terrain);
  const plants: Plant[] = [];
  for (let row = 0; row < layout.height; row += 21) {
    for (let column = 0; column < layout.width; column += 25) {
      const roll = (salt: number): number => hash(column + shift, row, salt);
      const x = column + Math.trunc(roll(70) * 13);
      const y = row + Math.trunc(roll(71) * 11);
      const shore = terrain.shore.at(x, y);
      if (shore < 5 || terrain.path.at(x, y) < 18) continue;
      const isClear = (room: number): boolean => taken.every((t) => isOutside(t, x, y, room));
      const plot: Plot = { x, y, shore, roll, isClear };
      const look = terrain.isGrass(x, y)
        ? (treeAt(plot, layout, isOvergrown) ?? shrubAt(plot, isOvergrown))
        : beachPlantAt(plot, layout.woodland);
      if (look) plants.push({ ...look, x, y });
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

function beachPlantAt(plot: Plot, woodland: Woodland): Look | null {
  const { shore, roll } = plot;
  if (shore >= 13 || !plot.isClear(6)) return null;
  if (woodland === "palm" && roll(72) < 0.3) {
    return { kind: "palm", leaves: "palm", variant: Math.trunc(roll(74) * 2) };
  }
  return roll(72) > 0.93 ? { kind: "rock", leaves: "leaf", variant: 0 } : null;
}

function treeAt(
  plot: Plot,
  { seed, center, radius, woodland }: IslandLayout,
  isOvergrown: boolean,
): Look | null {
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
  const { kind, leaves } = pickSpecies(SPECIES[isOvergrown ? "overgrown" : woodland], roll(73));
  return { kind, leaves, variant: Math.trunc(roll(74) * 2) };
}

function shrubAt(plot: Plot, isOvergrown: boolean): Look | null {
  const { roll } = plot;
  if (plot.shore < 17 || !plot.isClear(1)) return null;
  const leaves = isOvergrown ? "dark" : "leaf";
  if (roll(76) < 0.035) {
    return { kind: roll(77) > 0.5 ? "flowering bush" : "bush", leaves, variant: 0 };
  }
  return roll(76) > 0.98 ? { kind: "rock", leaves, variant: roll(77) > 0.5 ? 1 : 0 } : null;
}
