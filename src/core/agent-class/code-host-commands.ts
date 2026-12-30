const PROGRAM = /(?:^|\/)(?:gh|glab)$/;
const OPTIONS_WITH_VALUE = new Set(["-R", "--repo", "--hostname"]);
/** Without a subcommand of their own. */
const READING_GROUPS = new Set(["browse", "completion", "help", "search", "status", "version"]);
const READING_ACTIONS = new Set(
  "checkout checks clone diff download list ls status verify view watch".split(" "),
);
/** An `api` request that isn't a plain read. */
const API_WRITE = /^(?:-X|--method|-f|-F|--field|--raw-field|--input)/;

/**
 * Whether a command changes something on GitHub or GitLab. Anything not known to only read
 * counts, so a new subcommand asks.
 */
export function changesCodeHost(command: string): boolean {
  // Also at brackets and separators, for a command that couldn't be taken apart.
  const words = command.split(/[\s()'"`;&|]+/);
  return words.some((word, i) => PROGRAM.test(word) && isChange(words.slice(i + 1)));
}

function isChange(args: readonly string[]): boolean {
  const [group, action] = withoutOptions(args);
  if (group === undefined || READING_GROUPS.has(group)) return false;
  if (group === "api") return args.some((arg) => API_WRITE.test(arg));
  return action !== undefined && !READING_ACTIONS.has(action);
}

function withoutOptions(words: readonly string[]): string[] {
  return words.filter(
    (word, i) => !word.startsWith("-") && !OPTIONS_WITH_VALUE.has(words[i - 1] ?? ""),
  );
}
