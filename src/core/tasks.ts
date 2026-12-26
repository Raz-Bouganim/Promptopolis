// The task list: every agent the user started, with its helpers, whoever needs the user first.

import { byRank } from "./crew.ts";
import { bubbleLine } from "./text/bubble-line.ts";
import type { AgentState, AgentStatus } from "./world.ts";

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

/** Tasks of the same rank keep their order, so the list stays calm while agents work. */
export function taskList(agents: readonly AgentState[]): TaskList {
  const isOver = (a: AgentState): boolean => a.status === "exited";
  const tasks = agents
    .filter((a) => a.parentAgentId === null)
    .map((agent) => ({
      agent,
      helpers: agents.filter((a) => a.parentAgentId === agent.id && !isOver(a)).sort(byRank),
    }));
  return {
    open: tasks
      .filter((t) => !isOver(t.agent))
      .sort((a, b) => byRank({ status: taskStatus(a) }, { status: taskStatus(b) })),
    ended: tasks.filter((t) => isOver(t.agent)).reverse(),
  };
}

/** The most urgent status in it: a helper's question holds up the whole task. */
export function taskStatus({ agent, helpers }: Task): AgentStatus {
  return [agent, ...helpers].sort(byRank)[0]?.status ?? agent.status;
}

/** What a task is called: the first sentence of what the user asked for. */
export function taskTitle({ task, name }: AgentState): string {
  return (task !== null && bubbleLine(task, 90)) || name;
}
