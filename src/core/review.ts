import { copyAround, type Copies } from "./copies.ts";
import { taskList, type Task } from "./tasks.ts";
import type { AgentState } from "./world.ts";

/**
 * The agents whose tasks are done and left changes for the user to review, until those are merged.
 * Only for tasks with their own copy: elsewhere git can't tell whose changes they are.
 */
export function readyForReview(agents: readonly AgentState[], copies: Copies): ReadonlySet<string> {
  const isReady = ({ agent, helpers }: Task): boolean =>
    agent.status === "idle" &&
    !agent.wasInterrupted &&
    helpers.length === 0 &&
    copies[copyAround(agent.cwd) ?? ""]?.hasChanges === true;
  return new Set(
    taskList(agents)
      .open.filter(isReady)
      .map(({ agent }) => agent.id),
  );
}
