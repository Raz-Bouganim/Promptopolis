import { agentHue } from "../../../../../core/text/agent-color.ts";
import { hash, seedFrom } from "../island/noise.ts";
import { HEADS, BODIES, LEGS, type Facing, type Headwear } from "./people-rows.ts";
import { hex, INK, RAMPS, RED, WHITE, type Color, type Ramp } from "./palette.ts";
import { fromRows, Pixels } from "./pixels.ts";

export const PERSON_WIDTH = 16;
export const PERSON_HEIGHT = 21;

const SKIN = { base: hex("f6c79c"), shade: hex("c98060") };

type HairColor = readonly [base: Color, shade: Color];

const HAIR_COLORS: readonly HairColor[] = [
  [hex("8a5a3c"), hex("65402f")],
  [hex("4a3a48"), hex("352a38")],
  [hex("c8743c"), hex("99502e")],
  [hex("e3b45c"), hex("b5813a")],
];

export interface Look {
  readonly headwear: Headwear;
  readonly hat: Ramp;
  readonly hasGlasses: boolean;
  readonly coat: { readonly base: Color; readonly shade: Color };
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
export function lookOf(agentId: string, agentClass: string): Look {
  const hue = agentHue(agentId);
  const hair = Math.trunc(hash(seedFrom(agentId), 1) * HAIR_COLORS.length);
  return {
    ...(CLASS_LOOKS[agentClass] ?? PLAIN),
    coat: { base: fromHsl(hue, 0.65, 0.65), shade: fromHsl(hue, 0.5, 0.48) },
    hair: HAIR_COLORS[hair] ?? [INK, INK],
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

function personColors({ hat, coat, hair }: Look): Record<string, Color> {
  return {
    o: INK,
    e: INK,
    h: hair[0],
    H: hair[1],
    s: SKIN.base,
    S: SKIN.shade,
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
