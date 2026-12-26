/** What to do with a tool call before the user's own permission rules run. */
export type ToolVerdict =
  { readonly kind: "pass" } | { readonly kind: "ask"; readonly reason: string };

/** Tools that can't get an agent past its limits, so every role has them. A skill only
 *  adds instructions, and a subagent it starts keeps the role's tools and hook. Without
 *  `ToolSearch`, every MCP tool's full description is loaded when a session starts. */
export const COMMON_TOOLS: readonly string[] = ["AskUserQuestion", "Skill", "ToolSearch"];

/** One role: a hard cap on tools, not a description of what an agent tends to do. */
export interface AgentClassPolicy {
  /** The label used everywhere: agent files, forms and event logs. */
  readonly name: string;
  /** What it is for, in a few words. */
  readonly purpose: string;
  /** Built-in tools beside `COMMON_TOOLS`. The model never sees any other. */
  readonly tools: readonly string[];
  /** `ask` = every MCP call needs the user, whatever their settings allow. */
  readonly mcp: "settings" | "ask";
}
