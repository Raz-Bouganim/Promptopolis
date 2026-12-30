// The tasks' boats of one island: which lies where, whether or not anyone is looking.

import type { NeedKind } from "../../../../core/needs.ts";
import { taskList, taskNeed, type Task } from "../../../../core/tasks.ts";
import type { AgentState } from "../../../../core/world.ts";
import type { BoatLook, Signal } from "./art/boats.ts";
import { lookOf } from "./art/people.ts";

export interface Boat {
  readonly agentId: string;
  /** At the pier, with work that is ready to review. */
  readonly isDocked: boolean;
  /** Counted apart for docked and moored boats. */
  readonly slot: number;
  readonly look: BoatLook;
}

const SIGNALS: Readonly<Record<NeedKind, Signal>> = {
  answer: "needs-you",
  failed: "failed",
  finished: null,
};

export class Fleet {
  #boats = new Map<string, Boat>();

  get boats(): readonly Boat[] {
    return [...this.#boats.values()];
  }

  /**
   * A boat keeps its place until it docks, leaves the dock or its task ends.
   *
   * @param ready - the agents whose work is ready to review
   */
  show(agents: readonly AgentState[], ready: ReadonlySet<string>): void {
    const tasks = taskList(agents).open;
    const isDocked = ({ agent }: Task): boolean => ready.has(agent.id);
    this.#boats = new Map([
      ...this.#place(tasks.filter(isDocked), true),
      ...this.#place(
        tasks.filter((task) => !isDocked(task)),
        false,
      ),
    ]);
  }

  #place(tasks: readonly Task[], isDocked: boolean): (readonly [string, Boat])[] {
    const slotBefore = (id: string): number | undefined => {
      const boat = this.#boats.get(id);
      return boat?.isDocked === isDocked ? boat.slot : undefined;
    };
    const taken = new Set(tasks.map(({ agent }) => slotBefore(agent.id)));
    const freeSlot = (): number => {
      let slot = 0;
      while (taken.has(slot)) slot++;
      taken.add(slot);
      return slot;
    };
    return tasks.map((task) => {
      const { id } = task.agent;
      const slot = slotBefore(id) ?? freeSlot();
      return [id, { agentId: id, isDocked, slot, look: boatLook(task, isDocked) }];
    });
  }
}

function boatLook(task: Task, hasCargo: boolean): BoatLook {
  const need = taskNeed(task);
  const signal = need && SIGNALS[need];
  const isAtWork = [task.agent, ...task.helpers].some((a) => a.status !== "idle");
  const isUnderSail = isAtWork && signal === null;
  return { coat: lookOf(task.agent).coat, isUnderSail, hasCargo, signal };
}
