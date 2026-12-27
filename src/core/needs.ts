// What needs the user, and in which order. The task list, the "next" key and the notifications
// all read it, so they never disagree.

import type { AgentState } from "./world.ts";

/** An open ask, a stopped agent, or finished work nobody has looked at yet. */
export type NeedKind = "answer" | "failed" | "finished";

export interface Need {
  readonly agentId: string;
  readonly kind: NeedKind;
  /** The same until the agent needs something new. */
  readonly key: string;
  /** Looking at the agent is enough; it doesn't wait for a reply. */
  readonly clearsOnSight: boolean;
}

/** The `key`s of the needs the user has looked at. */
export type SeenNeeds = ReadonlySet<string>;

const NOTHING_SEEN: SeenNeeds = new Set();

const NEED_RANK: Readonly<Record<NeedKind, number>> = { answer: 0, failed: 1, finished: 2 };
const BUSY_RANK = 3;
const IDLE_RANK = 4;
const GONE_RANK = 5;

/**
 * What an agent needs from the user, whether or not they have seen it.
 *
 * @returns `null` too for one failed tool call: the agent works on by itself
 */
export function needOf(agent: AgentState): Need | null {
  const { id: agentId, status, pendingPermissions, turnError } = agent;
  const isRoot = agent.parentAgentId === null;
  const need = (kind: NeedKind, occasion: string | number, clearsOnSight: boolean): Need => ({
    agentId,
    kind,
    key: `${agentId}:${kind}:${occasion}`,
    clearsOnSight,
  });

  if (status === "blocked") return need("answer", pendingPermissions[0]?.toolCallId ?? "", false);
  if (status === "erroring" && turnError !== null) return need("failed", lastWord(agent), false);
  if (!isRoot) return null;
  if (status === "exited" && agent.exitReason !== "stopped") return need("failed", "exit", true);
  // What finished before Promptopolis was closed is old news.
  const isNews = !agent.wasInterrupted && !agent.isSuspended;
  if (status === "idle" && isNews) return need("finished", lastWord(agent), true);
  return null;
}

/** Where an agent belongs in a list, lowest first. Works for a helper too. */
export function attentionRank(agent: AgentState, seen: SeenNeeds = NOTHING_SEEN): number {
  const need = needOf(agent);
  if (need && isOpen(need, seen)) return NEED_RANK[need.kind];
  if (agent.status === "exited") return GONE_RANK;
  return agent.status === "idle" ? IDLE_RANK : BUSY_RANK;
}

/** Everything that needs the user, the most urgent first. Equals keep their order. */
export function openNeeds(
  agents: readonly AgentState[],
  seen: SeenNeeds = NOTHING_SEEN,
): readonly Need[] {
  return agents
    .flatMap((agent) => needOf(agent) ?? [])
    .filter((need) => isOpen(need, seen))
    .sort((a, b) => NEED_RANK[a.kind] - NEED_RANK[b.kind]);
}

/**
 * Where to go next. Goes round, so nothing you skip is lost.
 *
 * @param needs     - in order, as `openNeeds` gives them
 * @param currentId - the agent you are with
 */
export function nextNeed(needs: readonly Need[], currentId: string | null): Need | null {
  const at = needs.findIndex((need) => need.agentId === currentId);
  return needs[(at + 1) % needs.length] ?? null;
}

function isOpen(need: Need, seen: SeenNeeds): boolean {
  return !(need.clearsOnSight && seen.has(need.key));
}

/** Changes with every reply, and not with readings that arrive after the work is done. */
function lastWord({ transcript }: AgentState): number {
  return transcript.at(-1)?.seq ?? 0;
}
