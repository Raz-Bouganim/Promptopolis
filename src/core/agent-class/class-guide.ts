import { canRunCommands, policyForClass } from "./registry.ts";
import { isWithinLimits, NO_LIMITS, type ToolLimits } from "./tool-limits.ts";

export interface ClassAbility {
  readonly label: string;
  readonly level: "yes" | "limited" | "no";
  /** What a `limited` ability is limited to. */
  readonly limit?: string;
}

export interface ClassGuide {
  readonly purpose: string;
  readonly abilities: readonly ClassAbility[];
}

const TOOL_ABILITIES: readonly { readonly label: string; readonly tools: readonly string[] }[] = [
  { label: "Read and search the project", tools: ["Read", "Grep", "Glob"] },
  { label: "Change files", tools: ["Write", "Edit", "MultiEdit", "NotebookEdit"] },
  { label: "Run commands", tools: ["Bash"] },
  { label: "Search the web", tools: ["WebSearch", "WebFetch"] },
  { label: "Start subagents", tools: ["Task", "Agent"] },
];

/**
 * What a role can and can't do, read from the policy that enforces it.
 *
 * @param limits - what the agent's own file takes away from that
 * @returns `null` for an unknown role
 */
export function classGuide(agentClass: string, limits: ToolLimits = NO_LIMITS): ClassGuide | null {
  const policy = policyForClass(agentClass);
  if (!policy) return null;

  const abilities = TOOL_ABILITIES.map(({ label, tools }): ClassAbility => {
    const has = (tool: string): boolean =>
      policy.tools.includes(tool) && isWithinLimits(limits, tool);
    return { label, level: tools.some(has) ? "yes" : "no" };
  });
  const push: ClassAbility =
    policy.tools.includes("Bash") && isWithinLimits(limits, "Bash")
      ? { label: "Push, publish and deploy", level: "limited", limit: "asks you every time" }
      : { label: "Push, publish and deploy", level: "no" };
  const isMcpListed = limits.allowed?.some((tool) => tool.startsWith("mcp__")) ?? true;
  const mcp: ClassAbility = !isMcpListed
    ? { label: "Use MCP tools", level: "no" }
    : policy.mcp === "ask"
      ? { label: "Use MCP tools", level: "limited", limit: "asks you every time" }
      : { label: "Use MCP tools", level: "yes" };

  const skills: ClassAbility = !isWithinLimits(limits, "Skill")
    ? { label: "Use your skills", level: "no" }
    : canRunCommands(agentClass)
      ? { label: "Use your skills", level: "yes" }
      : { label: "Use your skills", level: "limited", limit: "without their built-in commands" };

  return { purpose: policy.purpose, abilities: [...abilities, push, mcp, skills] };
}
