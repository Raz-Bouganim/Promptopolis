// The buildings and trees of the whole-sea view, drawn small instead of shrunk.
// Letters: o outline, r/R/l roof or leaves, w/W wall, d wood, g/G stone, f fire, k/b brick.

import type { Tree } from "../island/plants.ts";
import { darken, EMBER, INK, RAMPS, type Color, type Ramp } from "./palette.ts";
import { fromRows, type Pixels } from "./pixels.ts";

const { cream, wood, rock, brick } = RAMPS;

function colorsOf(main: Ramp, outline: Color = INK): Record<string, Color> {
  return {
    o: outline,
    r: main[2],
    R: main[1],
    l: main[3],
    w: cream[2],
    W: cream[1],
    d: wood[1],
    g: rock[2],
    G: rock[1],
    f: EMBER,
    k: brick[2],
    b: brick[0],
  };
}

const LIBRARY = [
  ".....oo.....",
  "...oollro...",
  "..olllrrRo..",
  ".ollrrrrRRo.",
  "ollrrrrrrRRo",
  "oRRRRRRRRRRo",
  ".owbkwwbkWo.",
  ".owkbddkbWo.",
  ".oWWWddWWWo.",
  ".oooooooooo.",
];

const FORGE = [
  ".......ooo..",
  ".......ogo..",
  "...ooooogo..",
  "..olllrrGo..",
  ".ollrrrrRRo.",
  "olrrrrrrRRRo",
  "oRRRRRRRRRRo",
  ".oggGbbbGGo.",
  ".oggbbbbbGo.",
  ".oGGbbbbbGo.",
  ".oooooooooo.",
];

const LIGHTHOUSE = [
  "....oo..",
  "...orRo.",
  "..orrRRo",
  "..ooooo.",
  "..ogwgo.",
  ".oooooo.",
  "..owwWo.",
  "..owwWo.",
  "..okkbo.",
  "..owwWo.",
  "..okkbo.",
  ".owwwWo.",
  ".owwwWWo",
  ".ooooooo",
];

const TENT = ["...oo...", "..orwo..", ".orwrwo.", ".orworwo", "orwoowro", "oooooooo"];
const TARGET = [".ooo.", "owwwo", "owkwo", "owwwo", ".ooo."];
const CRATES = ["ooooooooo", "ollRollRo", "olrRolrRo", "orrRorrRo", "ooooooooo"];
const CAMPFIRE = ["..f.", ".ff.", "fkkf", ".kk."];

const TREES: Readonly<Record<Tree, readonly string[]>> = {
  round: ["..ooo..", ".olrRo.", "olrrrRo", "orrrRRo", ".oRRRo.", "..odo..", "..ooo.."],
  small: ["..ooo..", ".olrRo.", "olrrrRo", "orrrRRo", ".oRRRo.", "..odo..", "..ooo.."],
  pine: ["...o...", "..olo..", "..orRo.", ".olrRo.", ".orrRRo", "olrrRRo", "ooodooo"],
  palm: [".oo.oo.", "olroolo", "orrrrRo", ".oRdoRo", "..odo..", "..odo..", "..ooo.."],
};

const SHIP = [
  "......oo.....",
  ".....odko....",
  "....owdwo....",
  "...owwdwwo...",
  "..owwwdwWWo..",
  "..owwwdwWWo..",
  ".owwwwdwwWWo.",
  ".ooooodooooo.",
  "ooodddddddooo",
  "okkkkkkkkkkko",
  ".odddddddddo.",
  "..ooooooooo..",
];

export const miniLibrary = (roof: Ramp): Pixels => fromRows(LIBRARY, colorsOf(roof));
export const miniForge = (): Pixels => fromRows(FORGE, colorsOf(brick));
export const miniLighthouse = (roof: Ramp): Pixels => fromRows(LIGHTHOUSE, colorsOf(roof));
export const miniTent = (stripes: Ramp): Pixels => fromRows(TENT, colorsOf(stripes));
export const miniTarget = (): Pixels => fromRows(TARGET, colorsOf(brick));
export const miniCrates = (): Pixels => fromRows(CRATES, colorsOf(wood));
export const miniCampfire = (): Pixels => fromRows(CAMPFIRE, colorsOf(brick));
export const miniShip = (): Pixels => fromRows(SHIP, colorsOf(brick));

export function miniTree(kind: Tree, leaves: Ramp): Pixels {
  return fromRows(TREES[kind], colorsOf(leaves, darken(leaves[0], 0.6)));
}
