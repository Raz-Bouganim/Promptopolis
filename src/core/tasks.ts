// The task list: every agent the user started, with its helpers, whoever needs the user first.

import { attentionRank, openNeeds, type NeedKind, type SeenNeeds } from "./needs.ts";
import { bubbleLine } from "./text/bubble-line.ts";
import type { AgentState } from "./world.ts";

export interface Task {
  readonly agent: AgentState;
  /** The subagents still at work on it. */
  readonly helpers: readonly AgentState[];
}

export interface TaskList {
  readonly open: readonly Task[];
  /** Their sessions ended. Latest first. */
  readonly ended: readonly Task[];
}

/**
 * Tasks of the same rank keep their order, so the list stays calm while agents work.
 *
 * @param seen - finished work in it no longer counts as needing the user
 */
export function taskList(agents: readonly AgentState[], seen?: SeenNeeds): TaskList {
  const isOver = (a: AgentState): boolean => a.status === "exited";
  const rank = (a: AgentState): number => attentionRank(a, seen);
  // A helper's question holds up the whole task.
  const taskRank = ({ agent, helpers }: Task): number => Math.min(...[agent, ...helpers].map(rank));
  const tasks = agents
    .filter((a) => a.parentAgentId === null)
    .map((agent) => ({
      agent,
      helpers: agents
        .filter((a) => a.parentAgentId === agent.id && !isOver(a))
        .sort((a, b) => rank(a) - rank(b)),
    }));
  return {
    open: tasks.filter((t) => !isOver(t.agent)).sort((a, b) => taskRank(a) - taskRank(b)),
    ended: tasks.filter((t) => isOver(t.agent)).reverse(),
  };
}

/** The most urgent thing a task needs from the user, its helpers included. */
export function taskNeed({ agent, helpers }: Task): NeedKind | null {
  return openNeeds([agent, ...helpers])[0]?.kind ?? null;
}

/** What a task is called: the first sentence of what the user asked for. */
export function taskTitle({ task, name }: AgentState): string {
  return (task !== null && bubbleLine(task, 90)) || name;
}
