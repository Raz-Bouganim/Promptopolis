// Where each project's island lies in the sea. A project keeps its berth for good, so an
// island never moves; this has to be saved, because the history's order changes every day.

/** Berth numbers by project path. Berth 0 is the middle of the sea. */
export type Berths = Readonly<Record<string, number>>;

/** Gives each project that has no berth the free one nearest the middle, in the given order. */
export function withBerths(berths: Berths, projects: readonly string[]): Berths {
  const taken = new Set(Object.values(berths));
  const added: Record<string, number> = {};
  let next = 0;
  for (const project of projects) {
    if (Object.hasOwn(berths, project) || Object.hasOwn(added, project)) continue;
    while (taken.has(next)) next++;
    added[project] = next;
    taken.add(next);
  }
  return Object.keys(added).length === 0 ? berths : { ...berths, ...added };
}
