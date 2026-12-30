/** Lower is better; `null` = no match. */
function rank(path: string, query: string): number | null {
  const lower = path.toLowerCase();
  const name = lower.slice(lower.lastIndexOf("/") + 1);
  if (name.startsWith(query)) return 0;
  if (name.includes(query)) return 1;
  if (lower.includes(query)) return 2;
  return hasInOrder(lower, query) ? 3 : null;
}

function hasInOrder(text: string, letters: string): boolean {
  let from = 0;
  for (const letter of letters) {
    const at = text.indexOf(letter, from);
    if (at === -1) return false;
    from = at + letter.length;
  }
  return true;
}

/**
 * The files a typed piece of a path most likely means, best first.
 *
 * @param query - `""` gives the shortest paths
 */
export function fileMatches(paths: readonly string[], query: string, limit: number): string[] {
  const wanted = query.toLowerCase();
  return paths
    .flatMap((path) => {
      const order = rank(path, wanted);
      return order === null ? [] : [{ path, order }];
    })
    .sort(
      (a, b) => a.order - b.order || a.path.length - b.path.length || a.path.localeCompare(b.path),
    )
    .slice(0, limit)
    .map(({ path }) => path);
}
