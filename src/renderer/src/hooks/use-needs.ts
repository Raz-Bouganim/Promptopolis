import { useState } from "react";
import { needOf, openNeeds, type Need, type SeenNeeds } from "../../../core/needs.ts";
import { agentList } from "../../../core/selectors.ts";
import type { WorldState } from "../../../core/world.ts";

export interface Needs {
  /** The most urgent first. */
  readonly open: readonly Need[];
  /** What the user has looked at, since the window opened. */
  readonly seen: SeenNeeds;
}

/** @param shownId - the agent the user is looking at */
export function useNeeds(world: WorldState, shownId: string | null): Needs {
  const [seen, setSeen] = useState<SeenNeeds>(new Set());
  const shown = shownId === null ? undefined : world.agents[shownId];
  const need = shown ? needOf(shown) : null;
  // Set while rendering, so what you look at never shows as unseen for a frame.
  if (need?.clearsOnSight && !seen.has(need.key)) setSeen(new Set([...seen, need.key]));
  return { open: openNeeds(agentList(world), seen), seen };
}
