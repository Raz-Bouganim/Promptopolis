/**
 * The agent-class registry: collects the per-class policy modules and exposes
 * the lookups the rest of the app uses. A data structure, not a switch —
 * adding a class is a new module plus one line here.
 */

import { evaluateBashPolicy } from "./bash-guard.ts";
import { builder } from "./builder.ts";
import { keeper } from "./keeper.ts";
import type { ToolInput } from "../events.ts";
import {
  COMMON_TOOLS,
  type AgentClassPolicy,
  type BashVerdict,
  type ToolVerdict,
} from "./policy.ts";
import { reviewer } from "./reviewer.ts";
import { runner } from "./runner.ts";
import { scout } from "./scout.ts";

/** Every known class, in display order. */
const CLASS_POLICIES: readonly AgentClassPolicy[] = [scout, builder, reviewer, runner, keeper];

const BY_NAME: ReadonlyMap<string, AgentClassPolicy> = new Map(
  CLASS_POLICIES.map((p) => [p.name, p]),
);

export function policyForClass(agentClass: string): AgentClassPolicy | undefined {
  return BY_NAME.get(agentClass);
}

/**
 * The known class names, in display order.
 *
 * @returns the class names (a fresh array)
 */
export function knownClasses(): string[] {
  return CLASS_POLICIES.map((p) => p.name);
}

/**
 * The built-in tools a class may use — the hard cap passed to `query()`.
 *
 * @param agentClass - the class name
 * @returns the tool allow-list (a fresh array), or `undefined` for an unknown
 *          class, meaning "no restriction" (the caller decides if that is safe)
 */
export function toolsForClass(agentClass: string): string[] | undefined {
  const policy = BY_NAME.get(agentClass);
  return policy ? [...policy.tools, ...COMMON_TOOLS] : undefined;
}

/** Whether a class may run any shell command. True for an unknown class, which has no limits. */
export function hasOpenShell(agentClass: string): boolean {
  const policy = BY_NAME.get(agentClass);
  return !policy || (policy.tools.includes("Bash") && !policy.bash);
}

const CHANGING_TOOLS: readonly string[] = ["Edit", "Write", "NotebookEdit", "Bash"];

/** Whether a class can change files. True for an unknown class, which has no limits. */
export function canChangeFiles(agentClass: string): boolean {
  const policy = BY_NAME.get(agentClass);
  return !policy || policy.tools.some((tool) => CHANGING_TOOLS.includes(tool));
}

/**
 * May this class run this shell command?
 *
 * @param agentClass - the class name
 * @param command    - the raw shell command
 * @returns `{ ok: true }` for any class with no Bash policy (Builder, or an
 *          unknown class), otherwise the policy's verdict
 */
export function bashCommandAllowed(agentClass: string, command: string): BashVerdict {
  const policy = BY_NAME.get(agentClass);
  if (!policy?.bash) return { ok: true };
  return evaluateBashPolicy(policy.bash, command);
}

/**
 * The class's say on one tool call. `tools` already hides built-in tools it lacks;
 * this covers what that cap can't see: shell commands and MCP tools.
 *
 * @param input - only `Bash` inspects it; a missing command is judged as an empty one
 */
export function toolVerdict(agentClass: string, tool: string, input: ToolInput): ToolVerdict {
  if (tool === "Bash") {
    const command = typeof input["command"] === "string" ? input["command"] : "";
    const verdict = bashCommandAllowed(agentClass, command);
    return verdict.ok ? { kind: "pass" } : { kind: "deny", reason: verdict.reason };
  }
  if (tool.startsWith("mcp__") && BY_NAME.get(agentClass)?.mcp === "ask") {
    return { kind: "ask", reason: `${agentClass} asks before using an MCP tool.` };
  }
  return { kind: "pass" };
}
