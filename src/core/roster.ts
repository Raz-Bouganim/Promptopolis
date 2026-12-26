import { knownClasses, policyForClass, toolsForClass } from "./agent-class/registry.ts";
import { isWithinLimits, type ToolLimits } from "./agent-class/tool-limits.ts";
import type { AgentState } from "./world.ts";

/** `yours` works in every project; `project` only in the one it is saved in. */
export type RosterScope = "yours" | "project";

/** An agent saved in a `.claude/agents` file. */
export interface RosterMember {
  readonly name: string;
  /** When to use it, in its file's words. */
  readonly description: string;
  readonly scope: RosterScope;
  /** Absolute path. */
  readonly file: string;
  readonly agentClass: string;
  readonly limits: ToolLimits;
  /** `null` = the user's usual one. */
  readonly model: string | null;
}

/** What the user fills in to save an agent. */
export interface RosterDraft {
  readonly name: string;
  readonly description: string;
  /** `""` keeps Claude Code's own instructions. */
  readonly instructions: string;
  readonly agentClass: string;
  readonly scope: RosterScope;
}

/** The field a saved class goes in. Claude Code ignores fields it doesn't know. */
export const CLASS_FIELD = "promptopolisClass";

/** Narrowest first. Runner and Keeper are missing because a tool list can't say which
 *  shell commands they are held to. */
const CLASSES_BY_REACH: readonly string[] = ["Reviewer", "Scout"];

/**
 * The class an agent file stands for.
 *
 * @param named - what the file has in `CLASS_FIELD`
 */
export function classOf(named: unknown, limits: ToolLimits): string {
  const known = knownClasses().find((name) => name === named);
  if (known) return known;
  const reachable = BUILT_IN_TOOLS.filter((tool) => isWithinLimits(limits, tool));
  const fits = CLASSES_BY_REACH.find((name) => {
    const tools = toolsForClass(name) ?? [];
    return reachable.every((tool) => tools.includes(tool));
  });
  return fits ?? "Builder";
}

const BUILT_IN_TOOLS: readonly string[] = [
  ...new Set(knownClasses().flatMap((name) => toolsForClass(name) ?? [])),
];

/**
 * The limits written to a new agent's file, so the class holds in a terminal too. None for
 * a class free to use MCP tools, which a tool list would shut out.
 */
export function limitsToSave(agentClass: string): ToolLimits {
  const isOpen = policyForClass(agentClass)?.mcp === "settings";
  return { allowed: isOpen ? null : (toolsForClass(agentClass) ?? null), blocked: [] };
}

/** Why Claude Code or the roster wouldn't take this draft, or `null`. */
export function draftProblem(draft: RosterDraft, roster: readonly RosterMember[]): string | null {
  const name = draft.name.trim();
  if (!name) return "Give it a name.";
  if (name.length > 256) return "That name is too long.";
  if (name.startsWith("-")) return "A name can't start with a dash.";
  if (/[:\n]/.test(name)) return "A name can't contain a colon.";
  if (!draft.description.trim()) return "Say what it is for.";
  if (roster.some((m) => m.scope === draft.scope && nameKey(m.name) === nameKey(name))) {
    return `${name} is already in ${draft.scope === "yours" ? "your roster" : "this project's roster"}. Pick another name.`;
  }
  return null;
}

/** The agent at work under a roster member's name, if any. */
export function atWork(
  member: RosterMember,
  agents: readonly AgentState[],
  project: string | null,
): AgentState | undefined {
  return agents.find(
    (a) =>
      a.rosterName === member.name &&
      a.status !== "exited" &&
      (member.scope === "yours" || a.project === project),
  );
}

function nameKey(name: string): string {
  return name.trim().toLowerCase();
}
