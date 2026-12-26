import { INK, RAMPS, RED, WHITE } from "./palette.ts";
import { fromRows, Pixels } from "./pixels.ts";

const { wood, iron, rock, thatch, cream, blue, gold, brick, teal } = RAMPS;

export function anvil(): Pixels {
  const rows = [
    "iiiiiiiiii..",
    "jjjjjjjjjjj.",
    "...jjjj.....",
    "...kkkk.....",
    "..wwwwww....",
    "..wwwwwv....",
    "..vvvvvv....",
  ];
  const colors = { i: iron[3], j: iron[2], k: iron[1], w: wood[2], v: wood[1] };
  return fromRows(rows, colors).outlinedCopy();
}

export function logs(): Pixels {
  const p = new Pixels(26, 17);
  for (const [x, y] of [
    [5, 12],
    [13, 12],
    [21, 12],
    [9, 5],
    [17, 5],
  ] as const) {
    p.disc(x, y, 3.6, wood[1]).disc(x, y, 2.6, wood[3]).set(x, y, wood[1]);
  }
  return p.outline();
}

export function trainingDummy(): Pixels {
  const p = new Pixels(18, 28);
  p.rect(8, 16, 2, 10, wood[1]).rect(4, 25, 10, 2, wood[1]).rect(1, 11, 16, 3, thatch[2]);
  p.rect(5, 8, 8, 11, (x) => cream[x > 5 ? 1 : 2]);
  p.disc(8.5, 13, 2.4, RED).set(8, 13, WHITE).set(9, 13, WHITE);
  p.disc(8.5, 4, 3.4, thatch[2]).disc(7.5, 3, 1.6, thatch[3]);
  return p.outline();
}

export function target(): Pixels {
  const p = new Pixels(24, 30);
  p.line(6, 28, 10, 16, wood[1]).line(7, 28, 11, 16, wood[2]);
  p.line(18, 28, 14, 16, wood[1]).line(17, 28, 13, 16, wood[1]);
  p.disc(12, 12, 10, thatch[1]).disc(12, 12, 8.6, WHITE).disc(12, 12, 6.2, blue[2]);
  return p.disc(12, 12, 4, WHITE).disc(12, 12, 2, RED).outline();
}

export function post(): Pixels {
  const rows = ["aab", "aab", "bbc", "bbc", "bbc", "bbc", "bbc"];
  return fromRows(rows, { a: wood[3], b: wood[2], c: wood[1] }).outlinedCopy();
}

export function flagpole(): Pixels {
  const p = new Pixels(7, 46);
  p.rect(3, 3, 2, 40, (x) => wood[x ? 1 : 3]).disc(3.5, 2, 1.4, gold[2]);
  return p.rect(1, 42, 5, 3, rock[2]).outline();
}

export function logSeat(): Pixels {
  const p = new Pixels(24, 10);
  p.rect(1, 2, 21, 6, (x, y) => wood[x > 17 || y < 2 ? 3 : y < 4 ? 2 : 1]);
  return p.rect(19, 4, 2, 2, wood[1]).outline();
}

export function lamp(): Pixels {
  const p = new Pixels(9, 28);
  p.rect(4, 9, 2, 17, (x) => iron[x ? 0 : 1]).rect(2, 3, 6, 6, cream[1]);
  p.rect(1, 2, 8, 1, iron[1]).rect(3, 1, 4, 1, iron[1]).rect(2, 25, 6, 2, iron[1]);
  return p.outline();
}

export function desk(): Pixels {
  const p = new Pixels(26, 17);
  p.rect(1, 5, 24, 5, (_, y) => wood[y < 4 ? 3 : 1]);
  p.rect(2, 10, 3, 6, wood[1]).rect(21, 10, 3, 6, wood[1]);
  p.rect(4, 4, 9, 4, (x) => (x === 4 ? cream[0] : WHITE));
  return p.rect(16, 1, 7, 2, brick[2]).rect(17, 3, 7, 2, teal[2]).outline();
}

export function noticeBoard(): Pixels {
  const p = new Pixels(28, 26);
  p.rect(4, 8, 2, 17, wood[1]).rect(22, 8, 2, 17, wood[1]).rect(2, 7, 24, 13, wood[2]);
  p.rect(1, 3, 26, 4, (_, y) => brick[y < 2 ? 2 : 1]);
  return p.rect(5, 9, 6, 6, WHITE).rect(13, 10, 5, 8, gold[3]).rect(20, 9, 4, 5, teal[3]).outline();
}

export function crate(): Pixels {
  const p = new Pixels(16, 17);
  p.rect(1, 1, 14, 5, (_, y) => wood[y === 4 ? 1 : 3]);
  p.rect(1, 6, 14, 10, (x, y) => {
    const isFrame = x < 2 || x > 11 || y < 1 || y > 8;
    return wood[isFrame || (x - y + 20) % 14 < 2 ? 1 : 2];
  });
  return p.outline();
}

export function barrel(): Pixels {
  const p = new Pixels(13, 17);
  p.rect(1, 2, 11, 14, (x, y) => {
    if ((x === 0 || x === 10) && (y < 2 || y > 11)) return undefined;
    return y === 3 || y === 10 ? iron[1] : wood[x < 3 ? 3 : x < 8 ? 2 : 1];
  });
  return p.rect(2, 1, 9, 2, wood[3]).outline();
}

export function fireRing(): Pixels {
  const p = new Pixels(26, 30);
  for (const [x, y] of [
    [4, 22],
    [8, 19],
    [13, 18],
    [18, 19],
    [22, 22],
    [20, 26],
    [15, 27],
    [10, 27],
    [6, 26],
  ] as const) {
    p.disc(x, y, 2.2, rock[2]).set(x - 1, y - 1, rock[3]);
  }
  p.disc(13, 23, 5, iron[0], 2.4);
  return p.line(9, 24, 17, 21, wood[1]).line(9, 21, 17, 24, wood[2]).outline(INK);
}
