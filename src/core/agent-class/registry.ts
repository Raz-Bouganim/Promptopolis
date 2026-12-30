import type { ToolInput } from "../events.ts";
import { lookout } from "./lookout.ts";
import { COMMON_TOOLS, type AgentClassPolicy, type ToolVerdict } from "./policy.ts";
import { sharesWork } from "./shared-work.ts";
import { worker } from "./worker.ts";

/** Every role, in display order. */
const CLASS_POLICIES: readonly AgentClassPolicy[] = [worker, lookout];

/** Names in agent files saved before there were two roles. */
const FORMER_CLASSES: Readonly<Record<string, AgentClassPolicy>> = {
  Scout: lookout,
  Reviewer: lookout,
  Builder: worker,
  Runner: worker,
  Keeper: worker,
};

const BY_NAME: ReadonlyMap<string, AgentClassPolicy> = new Map([
  ...Object.entries(FORMER_CLASSES),
  ...CLASS_POLICIES.map((p) => [p.name, p] as const),
]);

/** Also takes a former class's name. */
export function policyForClass(agentClass: string): AgentClassPolicy | undefined {
  return BY_NAME.get(agentClass);
}

/** The role names in display order, the usual choice first. */
export function knownClasses(): string[] {
  return CLASS_POLICIES.map((p) => p.name);
}

/**
 * The built-in tools a role may use, as a hard cap for the session.
 *
 * @returns a fresh array, or `undefined` for an unknown role, which has no limits
 */
export function toolsForClass(agentClass: string): string[] | undefined {
  const policy = BY_NAME.get(agentClass);
  return policy ? [...policy.tools, ...COMMON_TOOLS] : undefined;
}

/** True for an unknown role, which has no limits. */
export function canRunCommands(agentClass: string): boolean {
  return BY_NAME.get(agentClass)?.tools.includes("Bash") ?? true;
}

/** Whether an agent could change its project, through an editing tool or a shell. */
export function canChangeFiles(agentClass: string): boolean {
  return canRunCommands(agentClass) || (BY_NAME.get(agentClass)?.tools.includes("Edit") ?? true);
}

/** What has to be asked first, however much the user's settings or auto mode would allow. */
export function toolVerdict(agentClass: string, tool: string, input: ToolInput): ToolVerdict {
  if (sharesWork(tool, input)) {
    return { kind: "ask", reason: "Pushing, publishing and deploying always need your yes." };
  }
  if (tool.startsWith("mcp__") && BY_NAME.get(agentClass)?.mcp === "ask") {
    return { kind: "ask", reason: `A ${agentClass} asks before using an MCP tool.` };
  }
  return { kind: "pass" };
}
