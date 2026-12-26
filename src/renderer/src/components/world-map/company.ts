// The agents of one island and where they walk, whether or not anyone is looking.

import type { Location } from "../../../../core/events.ts";
import type { AgentState } from "../../../../core/world.ts";
import type { IslandLayout } from "./island/layout.ts";
import { advance, freeSlot, standAt, walkTo, type Walker } from "./walk.ts";

export interface Member {
  readonly agent: AgentState;
  /** In the island's own art pixels. */
  readonly walker: Walker;
}

export class Company {
  readonly #layout: IslandLayout;
  #members = new Map<string, Member>();

  constructor(layout: IslandLayout) {
    this.#layout = layout;
  }

  get members(): readonly Member[] {
    return [...this.#members.values()];
  }

  /** The places someone has arrived at. */
  get busyPlaces(): ReadonlySet<Location> {
    const arrived = this.members.filter(({ walker }) => walker.route.length === 0);
    return new Set(arrived.map(({ walker }) => walker.place));
  }

  /** New agents stand where they are, and known ones set off to where they are now. */
  show(agents: readonly AgentState[]): void {
    const before = this.#members;
    this.#members = new Map();
    // Everyone who stays keeps a spot before anyone is given a new one.
    for (const { id } of agents) {
      const known = before.get(id);
      if (known) this.#members.set(id, known);
    }
    for (const agent of agents) {
      const walker = this.#members.get(agent.id)?.walker;
      const isThere = walker?.place === agent.location;
      const slot = isThere ? walker.slot : freeSlot(agent.location, this.#walkersBut(agent.id));
      const next = !walker
        ? standAt(this.#layout, agent.location, slot)
        : isThere
          ? walker
          : walkTo(this.#layout, walker, agent.location, slot);
      this.#members.set(agent.id, { agent, walker: next });
    }
  }

  advance(seconds: number): void {
    for (const [id, { agent, walker }] of this.#members) {
      if (walker.route.length > 0) {
        this.#members.set(id, { agent, walker: advance(walker, seconds) });
      }
    }
  }

  #walkersBut(id: string): Walker[] {
    return this.members.filter((m) => m.agent.id !== id).map((m) => m.walker);
  }
}
