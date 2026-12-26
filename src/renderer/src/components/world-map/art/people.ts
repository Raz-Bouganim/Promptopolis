import { agentHue, colorKey } from "../../../../../core/text/agent-color.ts";
import type { AgentState } from "../../../../../core/world.ts";
import type { YourLook } from "../../../../../core/you.ts";
import { hash, seedFrom } from "../island/noise.ts";
import { HEADS, BODIES, LEGS, type Facing, type Headwear } from "./people-rows.ts";
import { hex, INK, RAMPS, RED, WHITE, type Color, type Ramp } from "./palette.ts";
import { fromRows, Pixels } from "./pixels.ts";

export const PERSON_WIDTH = 16;
export const PERSON_HEIGHT = 21;

interface Tone {
  readonly base: Color;
  readonly shade: Color;
}

const SKIN_TONES: Readonly<Record<YourLook["skin"], Tone>> = {
  porcelain: { base: hex("ffe0c8"), shade: hex("d99f86") },
  peach: { base: hex("f6c79c"), shade: hex("c98060") },
  tan: { base: hex("dba070"), shade: hex("a86c48") },
  brown: { base: hex("a86e48"), shade: hex("7a4a34") },
  deep: { base: hex("74493a"), shade: hex("4f3030") },
};

type HairColor = readonly [base: Color, shade: Color];

const HAIR_COLORS: readonly HairColor[] = [
  [hex("8a5a3c"), hex("65402f")],
  [hex("4a3a48"), hex("352a38")],
  [hex("c8743c"), hex("99502e")],
  [hex("e3b45c"), hex("b5813a")],
];

const YOUR_HAIR: Readonly<Record<YourLook["hair"], HairColor>> = {
  black: [hex("4a3a48"), hex("352a38")],
  brown: [hex("8a5a3c"), hex("65402f")],
  auburn: [hex("c8743c"), hex("99502e")],
  blond: [hex("e3b45c"), hex("b5813a")],
  gray: [hex("c3c9d0"), hex("8d94a6")],
  teal: [hex("48a39c"), hex("2b7480")],
};

const YOUR_COATS: Readonly<Record<YourLook["coat"], Tone>> = {
  navy: { base: hex("41609f"), shade: hex("2c3a6b") },
  red: { base: hex("d94b45"), shade: hex("a02f3a") },
  green: { base: hex("55a550"), shade: hex("2f7a4b") },
  gold: { base: hex("efb13c"), shade: hex("c97a2e") },
  purple: { base: hex("9566b8"), shade: hex("694386") },
  teal: { base: hex("48a39c"), shade: hex("2b7480") },
};

export interface Look {
  readonly skin: Tone;
  readonly headwear: Headwear;
  readonly hat: Ramp;
  readonly hasGlasses: boolean;
  readonly coat: Tone;
  readonly hair: HairColor;
}

type ClassLook = Pick<Look, "headwear" | "hat" | "hasGlasses">;

const PLAIN: ClassLook = { headwear: "hair", hat: RAMPS.cream, hasGlasses: false };

/** What the class wears, so the class reads without the name. */
const CLASS_LOOKS: Readonly<Record<string, ClassLook>> = {
  Scout: { headwear: "brim", hat: RAMPS.leaf, hasGlasses: false },
  Builder: { headwear: "hard", hat: RAMPS.gold, hasGlasses: false },
  Reviewer: { headwear: "hair", hat: RAMPS.cream, hasGlasses: true },
  Runner: { headwear: "band", hat: RAMPS.brick, hasGlasses: false },
  Keeper: { headwear: "cap", hat: RAMPS.teal, hasGlasses: false },
};

/** The headgear follows the class; the coat is the agent's identity color. */
export function lookOf(agent: Pick<AgentState, "id" | "rosterName" | "agentClass">): Look {
  const key = colorKey(agent);
  const hue = agentHue(key);
  const hair = Math.trunc(hash(seedFrom(key), 1) * HAIR_COLORS.length);
  return {
    ...(CLASS_LOOKS[agent.agentClass] ?? PLAIN),
    skin: SKIN_TONES.peach,
    coat: { base: fromHsl(hue, 0.65, 0.65), shade: fromHsl(hue, 0.5, 0.48) },
    hair: HAIR_COLORS[hair] ?? [INK, INK],
  };
}

/** You wear the captain's cap, which no class has. */
export function yourLook({ skin, hair, coat }: YourLook): Look {
  return {
    headwear: "captain",
    hat: RAMPS.cream,
    hasGlasses: false,
    skin: SKIN_TONES[skin],
    hair: YOUR_HAIR[hair],
    coat: YOUR_COATS[coat],
  };
}

export type Stride = 0 | 1 | 2 | 3;

const LEG_POSE: Readonly<Record<Stride, 0 | 1 | 2>> = { 0: 0, 1: 1, 2: 0, 3: 2 };

export function person(look: Look, facing: Facing, stride: Stride): Pixels {
  const p = new Pixels(PERSON_WIDTH, PERSON_HEIGHT);
  const lift = stride % 2 ? 1 : 0;
  const colors = personColors(look);
  p.stamp(fromRows(LEGS[facing][LEG_POSE[stride]], colors), 0, 17);
  if (lift) p.stamp(fromRows(BODIES[facing].slice(-1), colors), 0, 16);
  p.stamp(fromRows([...HEADS[look.headwear][facing], ...BODIES[facing]], colors), 0, 3 - lift);
  if (look.hasGlasses && facing !== "up") {
    const rows =
      facing === "down"
        ? ["..gggooggg..", "..gwgggwgg..", "..gggooggg.."]
        : [".......gggg.", ".......gwwg.", ".......gggg."];
    p.stamp(fromRows(rows, { g: INK, w: hex("bfe6ee") }), 2, 8 - lift);
  }
  return p;
}

const HELPER_ROWS = [
  ".oooooo.",
  "oaaaaaAo",
  "oaaaaaAo",
  "ohssssho",
  "osesseSo",
  ".oooooo.",
  "occccCCo",
  "occccCCo",
  ".oppPPo.",
  "..oooo..",
];

/** A subagent: the same colors at half the size. */
export function helper(look: Look): Pixels {
  const colors = personColors(look);
  const bareHead = look.headwear === "hair" || look.headwear === "band";
  return fromRows(HELPER_ROWS, bareHead ? { ...colors, a: look.hair[0], A: look.hair[1] } : colors);
}

function personColors({ hat, coat, hair, skin }: Look): Record<string, Color> {
  return {
    o: INK,
    e: INK,
    h: hair[0],
    H: hair[1],
    s: skin.base,
    S: skin.shade,
    c: coat.base,
    C: coat.shade,
    b: RAMPS.wood[0],
    x: RAMPS.wood[1],
    p: RAMPS.iron[2],
    P: RAMPS.iron[1],
    a: hat[2],
    A: hat[1],
    t: WHITE,
    r: RED,
    g: RAMPS.gold[2],
  };
}

/** `hue` in degrees, `saturation` and `lightness` 0-1. */
function fromHsl(hue: number, saturation: number, lightness: number): Color {
  const spread = saturation * Math.min(lightness, 1 - lightness);
  const channel = (offset: number): number => {
    const k = (offset + hue / 30) % 12;
    return Math.round(255 * (lightness - spread * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [channel(0), channel(8), channel(4)];
}
