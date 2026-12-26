import type { FoundLink, ProjectPair } from "../../../../../core/links.ts";

/** How two projects are tied together on the map. */
export type CrossingKind = "land" | "bridge" | "sandbar";

export interface Crossing {
  readonly from: string;
  readonly to: string;
  readonly kind: CrossingKind;
}

export interface MapLinks {
  readonly joined: readonly ProjectPair[];
  readonly suggested: readonly FoundLink[];
  /** Joined projects that are libraries for others, and keep an island of their own. */
  readonly libraries: ReadonlySet<string>;
}

/** Tells suggestions apart from each other and from project paths. */
export function suggestionKey(from: string, to: string): string {
  return `${from}\n${to}`;
}

/**
 * Land joins neighbors, unless one is a library or the land would close a ring: ships have to
 * reach every harbor. Bridges join the rest.
 */
export function crossingsOf(
  { joined, suggested, libraries }: MapLinks,
  areNeighbors: (a: string, b: string) => boolean,
): Crossing[] {
  const landmassOf = new Map<string, string>();
  const root = (project: string): string => {
    const next = landmassOf.get(project);
    return next === undefined ? project : root(next);
  };
  const joins = joined.map(([from, to]): Crossing => {
    const isLibrary = libraries.has(from) || libraries.has(to);
    const isRing = root(from) === root(to);
    if (isLibrary || isRing || !areNeighbors(from, to)) return { from, to, kind: "bridge" };
    landmassOf.set(root(from), root(to));
    return { from, to, kind: "land" };
  });
  return [...joins, ...suggested.map(({ from, to }): Crossing => ({ from, to, kind: "sandbar" }))];
}
