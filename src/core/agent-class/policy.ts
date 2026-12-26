/**
 * What an agent class is allowed to do.
 *
 * Classes are permissions, not costumes (VISION / decided item #11): a class is
 * a hard allow-list of tools, enforced before the model sees the option, not a
 * description of what an agent tends to do.
 *
 * Each class is one `AgentClassPolicy` value in its own module (`scout.ts`,
 * `builder.ts`, …); `registry.ts` collects them and exposes the lookups the
 * rest of the app uses. `Bash` is one tool spanning many capabilities, so the
 * tool allow-list alone can't express "Runner may run tests but not write
 * source" — the classes that need it add a `bash` policy, evaluated by
 * `bash-guard.ts`.
 */

/** A verdict from a Bash policy check: allowed, or denied with a reason shown
 *  to the model and written to the event log. */
export type BashVerdict = { readonly ok: true } | { readonly ok: false; readonly reason: string };

/**
 * Per-class Bash gating. A command passes when EVERY simple command in it, nested
 * ones included, matches no `deny` pattern and at least one `allow` pattern.
 */
export interface BashPolicy {
  readonly allow: readonly RegExp[];
  readonly deny: readonly RegExp[];
  /** Off by default: a heredoc can feed a script to an interpreter. */
  readonly allowHeredoc?: boolean;
  /** What the allowed commands amount to, shown in the class guide. */
  readonly scope: string;
  /** Shown to the model on denial and written to the event log. */
  readonly reason: string;
}

/** What to do with a tool call before the user's own permission rules run. */
export type ToolVerdict =
  | { readonly kind: "pass" }
  | { readonly kind: "ask"; readonly reason: string }
  | { readonly kind: "deny"; readonly reason: string };

/** Tools that can't get a class past its limits, so every class has them. A skill only
 *  adds instructions, and a subagent it starts keeps the class's tools and hook. Without
 *  `ToolSearch`, every MCP tool's full description is loaded when a session starts. */
export const COMMON_TOOLS: readonly string[] = ["AskUserQuestion", "Skill", "ToolSearch"];

/** One agent class. `name` is the label used everywhere (roster files, the
 *  new agent form, event logs). */
export interface AgentClassPolicy {
  readonly name: string;
  /** What it is for, in a few words. */
  readonly purpose: string;
  /** The built-in tool names this class may use beside `COMMON_TOOLS` — a hard
   *  cap applied before the model sees the option. */
  readonly tools: readonly string[];
  /** Extra Bash gating, for classes where `Bash` is on the tool list but must
   *  not be a blank cheque (Runner, Keeper). */
  readonly bash?: BashPolicy;
  /** `ask` = every MCP call needs the user, whatever their settings allow. */
  readonly mcp: "settings" | "ask";
}
