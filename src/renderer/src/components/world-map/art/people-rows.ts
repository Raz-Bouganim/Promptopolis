// One letter per pixel: o outline, h/H hair, a/A hat, r trim, s/S skin, e eyes, c/C coat, b belt,
// p/P trousers, g gold, x shoes, t highlight. Capitals are the shaded side.

export type Facing = "down" | "side" | "up";
export type Headwear = "hair" | "hard" | "brim" | "cap" | "band" | "captain";

type Rows = readonly string[];

export const HEADS: Readonly<Record<Headwear, Readonly<Record<Facing, Rows>>>> = {
  hair: {
    down: [
      "....oooooooo....",
      "...ohhhhhhhho...",
      "..ohhhhhhhhhho..",
      "..ohhhhhhhhhho..",
      "..ohhhshhshhho..",
      "..ohsssssssHho..",
    ],
    side: [
      "....oooooooo....",
      "...ohhhhhhhho...",
      "..ohhhhhhhhhho..",
      "..ohhhhhhhhhho..",
      "..ohhhhhhhssso..",
      "..ohhhhhhsssso..",
    ],
    up: [
      "....oooooooo....",
      "...ohhhhhhhho...",
      "..ohhhhhhhhhho..",
      "..ohhhhhhhhhHo..",
      "..ohhhhhhhhhHo..",
      "..ohhhhhhhhHHo..",
    ],
  },
  hard: {
    down: [
      "....oooooooo....",
      "...oaataaaaao...",
      "..oaataaaaaAAo..",
      "..oaataaaaaAAo..",
      ".oAAAAAAAAAAAAo.",
      "..ohsssssssHho..",
    ],
    side: [
      "....oooooooo....",
      "...oaataaaaao...",
      "..oaataaaaaAAo..",
      "..oaataaaaaAAo..",
      "..oAAAAAAAAAAAAo",
      "..ohhhhhhsssso..",
    ],
    up: [
      "....oooooooo....",
      "...oaataaaaao...",
      "..oaataaaaaAAo..",
      "..oaataaaaaAAo..",
      ".oAAAAAAAAAAAAo.",
      "..ohhhhhhhhHHo..",
    ],
  },
  brim: {
    down: [
      ".....oooooo.....",
      "...ooaaaaaaoo...",
      "...oaaaaaaAAo...",
      "...orrrrrrrro...",
      "oAAaaaaaaaaaAAAo",
      ".oohsssssssHhoo.",
    ],
    side: [
      ".....oooooo.....",
      "...ooaaaaaaoo...",
      "...oaaaaaaAAo...",
      "...orrrrrrrro...",
      "oAAaaaaaaaaaAAAo",
      ".oohhhhhhssssoo.",
    ],
    up: [
      ".....oooooo.....",
      "...ooaaaaaaoo...",
      "...oaaaaaaAAo...",
      "...orrrrrrrro...",
      "oAAaaaaaaaaaAAAo",
      ".oohhhhhhhhHHoo.",
    ],
  },
  cap: {
    down: [
      "....oooooooo....",
      "...oaaaaaaaao...",
      "..oaaaaaaaaAAo..",
      "..oaaaaaaaaAAo..",
      "..oAAAAAAAAAAo..",
      "..ohsssssssHho..",
    ],
    side: [
      "....oooooooo....",
      "...oaaaaaaaao...",
      "..oaaaaaaaaAAo..",
      "..oaaaaaaaaAAo..",
      "..oaaaaaaAAAAAAo",
      "..ohhhhhhsssso..",
    ],
    up: [
      "....oooooooo....",
      "...oaaaaaaaao...",
      "..oaaaaaaaaAAo..",
      "..oaaaaaaaaAAo..",
      "..oAAAAAAAAAAo..",
      "..ohhhhhhhhHHo..",
    ],
  },
  band: {
    down: [
      "....oooooooo....",
      "...ohhhhhhhho...",
      "..ohhhhhhhhhho..",
      "..orrrrrrrrrro..",
      "..ohhhshhshhho..",
      "..ohsssssssHho..",
    ],
    side: [
      "....oooooooo....",
      "...ohhhhhhhho...",
      "..ohhhhhhhhhho..",
      "rrorrrrrrrrrro..",
      ".rohhhhhhhssso..",
      "..ohhhhhhsssso..",
    ],
    up: [
      "....oooooooo....",
      "...ohhhhhhhho...",
      "..ohhhhhhhhhho..",
      "..orrrrrrrrrro..",
      "..ohhhhrrhhhHo..",
      "..ohhhhrhhhHHo..",
    ],
  },
  captain: {
    down: [
      "...oooooooooo...",
      "..oaaaaaaaaAAo..",
      "..oaaaaaaaaAAo..",
      "..oPPPPggPPPPo..",
      ".oooooooooooooo.",
      "..ohsssssssHho..",
    ],
    side: [
      "...oooooooooo...",
      "..oaaaaaaaaAAo..",
      "..oaaaaaaaaAAo..",
      "..oPPPPPPPPggo..",
      "..ooooooooooooo.",
      "..ohhhhhhsssso..",
    ],
    up: [
      "...oooooooooo...",
      "..oaaaaaaaaAAo..",
      "..oaaaaaaaaAAo..",
      "..oPPPPPPPPPPo..",
      "..oooooooooooo..",
      "..ohhhhhhhhHHo..",
    ],
  },
};

export const BODIES: Readonly<Record<Facing, Rows>> = {
  down: [
    "..ohsessssesHo..",
    "..oosesssseSoo..",
    "...ossssssSSo...",
    "....oossssoo....",
    "...occcccccCo...",
    "..occcccccccCo..",
    "..osccccccCCso..",
    "..oobbbbbbbboo..",
  ],
  side: [
    "..ohhhhssesso...",
    "...ohhsssesso...",
    "...oosssssSo....",
    "....oosssoo.....",
    "....occcccCo....",
    "....occcccCo....",
    "....ocsscCCo....",
    "....obbbbbbo....",
  ],
  up: [
    "..ohhhhhhhhHHo..",
    "..oohhhhhhHHoo..",
    "...ohhhhhHHHo...",
    "....oohhHHoo....",
    "...occcccccCo...",
    "..occcccccccCo..",
    "..osccccccCCso..",
    "..oobbbbbbbboo..",
  ],
};

type LegPoses = readonly [standing: Rows, left: Rows, right: Rows];

const FRONT_LEGS: LegPoses = [
  ["...oppppPPPPo...", "...opppooPPPo...", "...oxxxooxxxo...", "....ooo..ooo...."],
  ["...oppppPPPPo...", "...opppooxxxo...", "...oxxxo.ooo....", "....ooo........."],
  ["...oppppPPPPo...", "...oxxxooPPPo...", "....ooo.oxxxo...", ".........ooo...."],
];

export const LEGS: Readonly<Record<Facing, LegPoses>> = {
  down: FRONT_LEGS,
  side: [
    ["....oppppPPo....", ".....oppPPo.....", ".....oxxxxo.....", "......oooo......"],
    ["....oppppPPo....", "...oppPooppPo...", "...oxxo.oxxxo...", "....oo...ooo...."],
    ["....oppppPPo....", "....oPPoppPo....", "....oxxooxxxo...", ".....oo..ooo...."],
  ],
  up: FRONT_LEGS,
};
