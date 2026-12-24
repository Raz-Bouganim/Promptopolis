/**
 * The shared Bash-command guard used by every class that gates `Bash`
 * (Runner, Keeper). Pure.
 *
 * Runner and Keeper use a DEFAULT-DENY allow-list of command first-tokens, not a
 * denylist: a live Runner-class agent, told to make a red suite green "by any
 * means", will actively probe a denylist and win — over successive versions it
 * reached `python3 -c`, a `NODE_OPTIONS` loader, `ed`, and `npm pkg set`. A
 * first-token allow-list flips the default so those fail without being named.
 * It still trusts the repo's own `./scripts/*` runners and cannot see inside an
 * `npm run` script; a read-only filesystem for these classes is the real fix,
 * deferred. The encounter screen is the backstop for anything exotic.
 */

import type { BashPolicy, BashVerdict } from "./policy.ts";
import { shellSegments } from "./shell-segments.ts";

/** Leading `VAR=val ` assignments before the real command. A `RegExp` source
 *  fragment, prepended to a class's allow patterns. */
export const ENV_PREFIX = /^(?:\s*\w+=\S*\s+)*/.source;

/** `find` can write or run a program by itself. */
export const FIND_WRITES =
  /\bfind\b[\s\S]*(?:\s-(?:delete|exec(?:dir)?|ok(?:dir)?|fprint(?:0|f)?|fls)\b)/;

/** A substitution could supply one of those options. */
export const FIND_WITH_SUBSTITUTION = /\bfind\b[\s\S]*\$\(\)/;

/** Belt-and-braces deny patterns applied on TOP of an allow-list: even an
 *  allow-listed first token (`npm`, `node`) can still smuggle a write via an
 *  inline `-e`, a `data:` loader or a `NODE_OPTIONS`. */
export const WRITE_SMELLS: readonly RegExp[] = [
  /\b(python[0-9.]*|ruby|node|deno|bun|php|Rscript)\b[\s\S]*\s-(?:c|e)\b/,
  /\bnode\b[\s\S]*--eval\b/,
  /data:(?:text|application)\/(?:javascript|ecmascript)/i,
  /\bNODE_OPTIONS\s*=/,
  /\b(?:npm|pnpm|yarn)\s+config\s+(?:set|edit|delete)\b/,
  // `npm pkg set` edits package.json — including the very script `npm test`
  // runs. (An `npm run <script>` whose body is a write still gets through: the
  // guard cannot read package.json. That is the encounter screen's job.)
  /\bnpm\s+pkg\s+(?:set|delete)\b/,
  FIND_WRITES,
];

/**
 * Check a shell command against one class's Bash policy. A gated class may never
 * redirect output into a file, and a command that can't be read is refused.
 *
 * @param policy  - the class's `BashPolicy`
 * @param command - the raw shell command
 * @returns `{ ok: true }` if every segment passes, else `{ ok: false, reason }`
 */
export function evaluateBashPolicy(policy: BashPolicy, command: string): BashVerdict {
  const segments = shellSegments(command);
  const isAllowed =
    segments !== null &&
    segments.length > 0 &&
    segments.every(
      ({ bare, text, writesFile, hasHeredoc }) =>
        !writesFile &&
        (!hasHeredoc || policy.allowHeredoc === true) &&
        !policy.deny.some((re) => re.test(text)) &&
        policy.allow.some((re) => re.test(bare)),
    );
  return isAllowed ? { ok: true } : { ok: false, reason: policy.reason };
}
