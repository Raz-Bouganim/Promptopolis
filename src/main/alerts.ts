/**
 * Decides when to notify the user: once for each new thing an agent needs, and only while they
 * are not looking. Electron is injected, never imported here.
 */

import { basename } from "node:path";
import type { PromptopolisEvent } from "../core/events.ts";
import { openNeeds } from "../core/needs.ts";
import { reduce, replay } from "../core/reducer.ts";
import { agentList } from "../core/selectors.ts";
import { needContext, needDetail, needHeadline } from "../core/text/need-text.ts";
import { initialWorld, type WorldState } from "../core/world.ts";

export interface Alert {
  agentId: string;
  title: string;
  /** Which task, and where. */
  context: string;
  body: string;
}

export interface AlertHooks {
  isUserLooking: () => boolean;
  /** Shows a notification and returns how to take it back. */
  notify: (alert: Alert) => () => void;
  /** How many agents can't go on without the user. */
  setBadge: (count: number) => void;
}

export class Alerts {
  private readonly hooks: AlertHooks;
  private world: WorldState = initialWorld();
  private readonly handled = new Set<string>();
  private readonly shown = new Map<string, () => void>();
  private badge = 0;

  constructor(hooks: AlertHooks) {
    this.hooks = hooks;
  }

  /** Takes in what happened before this launch, without notifying the user of it. */
  restore(events: readonly PromptopolisEvent[]): void {
    this.world = replay(events, this.world);
    this.acceptNeeds();
  }

  private acceptNeeds(): void {
    const needs = openNeeds(agentList(this.world));
    for (const { key } of needs) this.handled.add(key);
    this.updateBadge(needs.filter((need) => !need.clearsOnSight).length);
  }

  observe(event: PromptopolisEvent): void {
    const world = reduce(this.world, event);
    if (world === this.world) return;
    this.world = world;
    // The user closed Promptopolis, so they know.
    if (event.kind === "agent.suspended" && event.reason === undefined) this.acceptNeeds();

    const needs = openNeeds(agentList(world));
    for (const { key, kind, agentId } of needs) {
      if (this.handled.has(key)) continue;
      this.handled.add(key);
      const agent = world.agents[agentId];
      if (!agent || this.hooks.isUserLooking()) continue;
      const takeBack = this.hooks.notify({
        agentId,
        title: needHeadline(agent, kind),
        context: needContext(agent, basename(agent.project)),
        body: needDetail(agent, kind),
      });
      this.shown.set(key, takeBack);
    }

    const open = new Set(needs.map((need) => need.key));
    this.takeBack((key) => !open.has(key));
    this.updateBadge(needs.filter((need) => !need.clearsOnSight).length);
  }

  /** The user is back, and the app itself shows what needs them. */
  clear(): void {
    this.takeBack(() => true);
  }

  private takeBack(isOver: (key: string) => boolean): void {
    for (const [key, takeBack] of this.shown) {
      if (!isOver(key)) continue;
      takeBack();
      this.shown.delete(key);
    }
  }

  private updateBadge(count: number): void {
    if (count === this.badge) return;
    this.badge = count;
    this.hooks.setBadge(count);
  }
}
