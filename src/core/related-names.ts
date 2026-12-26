// Folder names that say two projects are parts of one product, such as `shop-web` and `shop-api`.

/** Words for a part of a product rather than for the product. */
const PARTS: ReadonlySet<string> = new Set([
  ...["frontend", "front", "web", "website", "site", "client", "ui", "admin", "dashboard"],
  ...["backend", "back", "server", "api", "service", "worker", "db", "database"],
  ...["app", "mobile", "ios", "android", "desktop", "cli", "extension", "bot"],
  ...["core", "shared", "common", "lib", "sdk", "infra", "docs", "e2e"],
]);

/**
 * Pairs each project with the first one of its product, so a product of many parts asks few
 * questions.
 */
export function relatedByName(
  projects: readonly { readonly project: string; readonly name: string }[],
): { readonly from: string; readonly to: string }[] {
  const products = new Map<string, { readonly project: string; readonly name: string }>();
  const pairs: { from: string; to: string }[] = [];
  for (const { project, name } of projects) {
    const words = wordsOf(name);
    const product = productOf(words);
    const first = products.get(product);
    if (!first) products.set(product, { project, name: words.join("-") });
    // Two folders with one name are more likely copies than parts.
    else if (first.name !== words.join("-")) pairs.push({ from: project, to: first.project });
  }
  return pairs;
}

function wordsOf(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** The name without the parts at its end. Its first word always stays. */
function productOf(words: readonly string[]): string {
  let length = words.length;
  while (length > 1 && PARTS.has(words[length - 1]!)) length--;
  return words.slice(0, length).join("-");
}
