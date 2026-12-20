import type { PromptopolisEvent } from "./events.ts";
import type { AgentState } from "./world.ts";

type Agents = Readonly<Record<string, AgentState>>;

function liveDescendants(agents: Agents, rootId: string): AgentState[] {
  return Object.values(agents)
    .filter((a) => a.parentAgentId === rootId && a.status !== "exited")
    .flatMap((c) => [c, ...liveDescendants(agents, c.id)]);
}

function expire(agents: Agents, rootId: string, reason: string): Agents {
  const orphans = liveDescendants(agents, rootId);
  if (orphans.length === 0) return agents;
  const next: Record<string, AgentState> = { ...agents };
  for (const child of orphans) {
    next[child.id] = {
      ...child,
      status: "exited",
      exitCode: null,
      exitReason: reason,
      activeTools: [],
      pendingPermissions: [],
      refusedToolCallIds: [],
      location: "route",
    };
  }
  return next;
}

/**
 * Ends tethered subagents that can no longer report, applied after the event's
 * own agent is updated. Subagents run inside the parent's stream, so they end
 * when it closes or the session is torn down.
 *
 * @returns `agents` unchanged when no rule applies
 */
export function settleTethered(agents: Agents, event: PromptopolisEvent): Agents {
  const agent = agents[event.agentId];
  if (!agent) return agents;

  // A follow-up only starts once the previous stream is over, so a subagent
  // still live at the next prompt missed its close.
  if (event.kind === "agent.stream_closed" || event.kind === "agent.prompt") {
    return expire(agents, agent.id, "session ended");
  }

  // Only a session teardown. An errored `result` exit ends a turn while the
  // stream, and any background subagent in it, keeps going.
  if (event.kind === "agent.exited" && event.source === "system") {
    return expire(agents, agent.id, "parent exited");
  }

  return agents;
}
