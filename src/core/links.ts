// Which projects belong together. A found link is only a suggestion: two projects are joined
// when the user says so.

/** Two project paths, in sorted order. */
export type ProjectPair = readonly [string, string];

/** More would bury the town under questions; the next ones follow as these are answered. */
export const SUGGESTIONS_SHOWN = 3;

export const LINK_REASONS: Readonly<Record<FoundLink["reason"], string>> = {
  uses: "uses",
  inside: "is inside",
  named: "shares a name with",
};

/** A sign, found on disk, that one project belongs with another. */
export interface FoundLink {
  readonly from: string;
  readonly to: string;
  /** `uses` = depends on its package, `inside` = its folder is in the other's, `named` = parts of one product by name. */
  readonly reason: "uses" | "inside" | "named";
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
  /** Projects that several joined ones use, and that use none of theirs. */
  readonly libraries: ReadonlySet<string>;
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
  const joinedHere = joined.filter(isShown);
  return {
    suggested: [...suggested.values()],
    joined: joinedHere,
    apart: apart.filter(isShown),
    libraries: librariesIn(found, joinedHere),
  };
}

function librariesIn(
  found: readonly FoundLink[],
  joined: readonly ProjectPair[],
): ReadonlySet<string> {
  const joinedKeys = new Set(joined.map(pairKey));
  const uses = found.filter(
    ({ from, to, reason }) => reason === "uses" && joinedKeys.has(pairKey(pairOf(from, to))),
  );
  const users = new Set(uses.map((u) => u.from));
  const isLibrary = (project: string): boolean =>
    !users.has(project) && uses.filter((u) => u.to === project).length > 1;
  return new Set(uses.map((u) => u.to).filter(isLibrary));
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

/** Whether the user joined these two themselves, not through others. */
export function areJoined(joined: readonly ProjectPair[], a: string, b: string): boolean {
  return joined.some((pair) => pairKey(pair) === pairKey(pairOf(a, b)));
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
