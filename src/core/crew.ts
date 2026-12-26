// The crew list: who is here, whoever needs the user first.

import type { OutsideSession } from "./town.ts";
import type { AgentState, AgentStatus } from "./world.ts";

export interface CrewList {
  readonly present: readonly AgentState[];
  /** Their sessions ended. Latest first. */
  readonly gone: readonly AgentState[];
}

const RANK: Readonly<Record<AgentStatus, number>> = {
  blocked: 0,
  erroring: 1,
  spawning: 2,
  thinking: 2,
  working: 2,
  waiting: 2,
  idle: 3,
  exited: 4,
};

/** Agents of the same rank keep their order, so the list stays calm while they work. */
export function crewList(agents: readonly AgentState[]): CrewList {
  const isGone = (a: AgentState): boolean => a.status === "exited";
  return {
    present: agents.filter((a) => !isGone(a)).sort(byRank),
    gone: agents.filter(isGone).reverse(),
  };
}

/** "1 needs you, 1 failed, 4 working", or `null` when nobody is here. */
export function crewSummary(
  agents: readonly AgentState[],
  outside: readonly OutsideSession[],
): string | null {
  const ranks = [...agents, ...outside].map((a) => RANK[a.status]);
  const count = (rank: number): number => ranks.filter((r) => r === rank).length;
  const [blocked, failed, working, idle] = [count(0), count(1), count(2), count(3)];
  const parts = [
    blocked > 0 && `${blocked} ${blocked === 1 ? "needs" : "need"} you`,
    failed > 0 && `${failed} failed`,
    working > 0 && `${working} working`,
    idle > 0 && `${idle} idle`,
  ].filter((part) => part !== false);
  return parts.length > 0 ? parts.join(", ") : null;
}

export function byRank(a: { status: AgentStatus }, b: { status: AgentStatus }): number {
  return RANK[a.status] - RANK[b.status];
}
