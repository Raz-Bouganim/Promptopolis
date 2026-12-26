import { agentList } from "./selectors.ts";
import type { AgentState, WorldState } from "./world.ts";

const NAMES: readonly string[] = [
  "Rowan",
  "Juniper",
  "Sorrel",
  "Hazel",
  "Linden",
  "Wren",
  "Aspen",
  "Clover",
  "Heron",
  "Maple",
  "Finch",
  "Willow",
];

const nameKey = (name: string): string => name.trim().toLowerCase();

/** Subagents are named after their task, so they never compete for a name. */
function rosterAgents(world: WorldState): AgentState[] {
  return agentList(world).filter((a) => a.parentAgentId === null);
}

/** Whether an agent that hasn't exited already answers to `name`, ignoring case. */
export function isNameTaken(world: WorldState, name: string): boolean {
  return rosterAgents(world).some(
    (a) => a.status !== "exited" && nameKey(a.name) === nameKey(name),
  );
}

/** `name` itself, or with the first number that makes it free. */
export function freeName(world: WorldState, name: string): string {
  for (let round = 1; ; round += 1) {
    const candidate = round === 1 ? name : `${name} ${round}`;
    if (!isNameTaken(world, candidate)) return candidate;
  }
}

/** The first name no agent has used in this world, exited ones included. */
export function suggestedName(world: WorldState): string {
  const used = new Set(rosterAgents(world).map((a) => nameKey(a.name)));
  for (let round = 1; ; round += 1) {
    const free = NAMES.map((n) => (round === 1 ? n : `${n} ${round}`)).find(
      (n) => !used.has(nameKey(n)),
    );
    if (free) return free;
  }
}
