// The tasks' boats of one island: which lies where, whether or not anyone is looking.

import type { NeedKind } from "../../../../core/needs.ts";
import { taskList, taskNeed, type Task } from "../../../../core/tasks.ts";
import type { AgentState } from "../../../../core/world.ts";
import type { BoatLook, Signal } from "./art/boats.ts";
import { lookOf } from "./art/people.ts";

export interface Boat {
  readonly agentId: string;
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

  /** A boat keeps its mooring until its task ends. */
  show(agents: readonly AgentState[]): void {
    const before = this.#boats;
    const tasks = taskList(agents).open;
    const taken = new Set(tasks.flatMap(({ agent }) => before.get(agent.id)?.slot ?? []));
    const freeSlot = (): number => {
      let slot = 0;
      while (taken.has(slot)) slot++;
      taken.add(slot);
      return slot;
    };
    this.#boats = new Map(
      tasks.map((task) => {
        const { id } = task.agent;
        const slot = before.get(id)?.slot ?? freeSlot();
        return [id, { agentId: id, slot, look: boatLook(task) }];
      }),
    );
  }
}

function boatLook(task: Task): BoatLook {
  const need = taskNeed(task);
  const signal = need && SIGNALS[need];
  const isAtWork = [task.agent, ...task.helpers].some((a) => a.status !== "idle");
  return { coat: lookOf(task.agent).coat, isUnderSail: isAtWork && signal === null, signal };
}
