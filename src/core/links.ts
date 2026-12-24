// Which projects belong together. A found link is only a suggestion: two projects are joined
// when the user says so.

/** Two project paths, in sorted order. */
export type ProjectPair = readonly [string, string];

/** A sign, found on disk, that one project belongs with another. */
export interface FoundLink {
  readonly from: string;
  readonly to: string;
  /** `uses` = depends on its package, `inside` = its folder is in the other's. */
  readonly reason: "uses" | "inside";
}

export interface LinkChoices {
  readonly joined: readonly ProjectPair[];
  /** Pairs the user said aren't related. */
  readonly apart: readonly ProjectPair[];
}

export interface TownLinks {
  readonly suggested: readonly FoundLink[];
  readonly joined: readonly ProjectPair[];
  readonly apart: readonly ProjectPair[];
}

/** The links between projects that are in the town. */
export function townLinks(
  found: readonly FoundLink[],
  { joined, apart }: LinkChoices,
  projects: ReadonlySet<string>,
): TownLinks {
  const isShown = ([a, b]: ProjectPair): boolean => projects.has(a) && projects.has(b);
  const answered = new Set([...joined, ...apart].map(pairKey));
  const suggested = new Map<string, FoundLink>();
  for (const link of found) {
    const pair = pairOf(link.from, link.to);
    const key = pairKey(pair);
    const isStronger = !suggested.has(key) || link.reason === "uses";
    if (isShown(pair) && !answered.has(key) && isStronger) suggested.set(key, link);
  }
  return {
    suggested: [...suggested.values()],
    joined: joined.filter(isShown),
    apart: apart.filter(isShown),
  };
}

export function joinProjects<T extends LinkChoices>(choices: T, a: string, b: string): T {
  const pair = pairOf(a, b);
  return {
    ...choices,
    joined: [...without(choices.joined, pair), pair],
    apart: without(choices.apart, pair),
  };
}

export function separateProjects<T extends LinkChoices>(choices: T, a: string, b: string): T {
  const pair = pairOf(a, b);
  return {
    ...choices,
    joined: without(choices.joined, pair),
    apart: [...without(choices.apart, pair), pair],
  };
}

function pairOf(a: string, b: string): ProjectPair {
  return a < b ? [a, b] : [b, a];
}

function pairKey(pair: ProjectPair): string {
  return JSON.stringify(pair);
}

function without(pairs: readonly ProjectPair[], pair: ProjectPair): ProjectPair[] {
  return pairs.filter((p) => pairKey(p) !== pairKey(pair));
}
