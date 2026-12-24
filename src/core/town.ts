// The town: one building per project, from Claude Code's own history plus the agents running
// now. A building is derived, never stored; only the user's hide/add choices are kept.

import { agentList } from "./selectors.ts";
import type { AgentState, WorldState } from "./world.ts";

/** How many recent projects the town opens with. */
export const RECENT_PROJECT_LIMIT = 12;

/** A building with no agents and no session for this long reads as untouched. */
export const UNTOUCHED_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

/** A project Claude Code has a past session in. */
export interface ProjectRecord {
  readonly path: string;
  /** Epoch ms. */
  readonly lastUsed: number;
}

/** What the user changed about the town, by project path. */
export interface TownChoices {
  readonly hidden: readonly string[];
  readonly added: readonly string[];
}

export const NO_CHOICES: TownChoices = { hidden: [], added: [] };

export interface TownPlace {
  /** The project's folder, which identifies it. */
  readonly project: string;
  /** The folder's name, with its parent's when two projects share one. */
  readonly label: string;
  /** Epoch ms, or `null` when no session is known. */
  readonly lastUsed: number | null;
}

export interface TownBuilding extends TownPlace {
  /** The agents still here; exited ones have left. */
  readonly agents: readonly AgentState[];
  /** Blocked or erroring — waiting on you. */
  readonly needsAttention: number;
  /** Spawning, thinking, working, or waiting on background work. */
  readonly busy: number;
  readonly idle: number;
}

export interface Town {
  readonly buildings: readonly TownBuilding[];
  /** Projects in the history that have no building, latest used first. */
  readonly elsewhere: readonly TownPlace[];
}

/**
 * Lays out the town. Order follows the history, not live activity, so a building never
 * moves while you look at it. A hidden project shows anyway while agents are in it.
 *
 * @param history - latest used first
 */
export function layOutTown(
  world: WorldState,
  history: readonly ProjectRecord[],
  choices: TownChoices,
): Town {
  const agentsByProject = groupByProject(agentList(world));
  const hidden = new Set(choices.hidden);
  const shown = new Set(
    [
      ...history.slice(0, RECENT_PROJECT_LIMIT).map((p) => p.path),
      ...choices.added,
      ...agentsByProject.keys(),
    ].filter((path) => !hidden.has(path) || agentsByProject.get(path)?.some(isHere)),
  );

  const known = [...new Set([...history.map((p) => p.path), ...shown])];
  const labels = projectLabels(known);
  const lastUsed = new Map(history.map((p) => [p.path, p.lastUsed]));

  const place = (project: string): TownPlace => ({
    project,
    label: labels.get(project) ?? project,
    lastUsed: latestUse(lastUsed.get(project), agentsByProject.get(project) ?? []),
  });
  return {
    buildings: known
      .filter((path) => shown.has(path))
      .map((path) => ({ ...place(path), ...tally(agentsByProject.get(path) ?? []) })),
    elsewhere: known.filter((path) => !shown.has(path)).map(place),
  };
}

/** Whether a building has stood without agents or sessions for a long time. */
export function isUntouched({ agents, lastUsed }: TownBuilding, now: number): boolean {
  return agents.length === 0 && lastUsed !== null && now - lastUsed > UNTOUCHED_AFTER_MS;
}

export function hideProject(choices: TownChoices, path: string): TownChoices {
  return {
    hidden: [...without(choices.hidden, path), path],
    added: without(choices.added, path),
  };
}

export function addProject(choices: TownChoices, path: string): TownChoices {
  return {
    hidden: without(choices.hidden, path),
    added: [...without(choices.added, path), path],
  };
}

function without(paths: readonly string[], path: string): string[] {
  return paths.filter((p) => p !== path);
}

function isHere(agent: AgentState): boolean {
  return agent.status !== "exited";
}

/** Skips an agent whose `agent.spawned` hasn't arrived, since its project isn't known yet. */
function groupByProject(agents: readonly AgentState[]): Map<string, AgentState[]> {
  const groups = new Map<string, AgentState[]>();
  for (const agent of agents) {
    if (agent.project === "") continue;
    groups.set(agent.project, [...(groups.get(agent.project) ?? []), agent]);
  }
  return groups;
}

function tally(
  all: readonly AgentState[],
): Pick<TownBuilding, "agents" | "needsAttention" | "busy" | "idle"> {
  const agents = all.filter(isHere);
  const needsAttention = agents.filter(
    (a) => a.status === "blocked" || a.status === "erroring",
  ).length;
  const idle = agents.filter((a) => a.status === "idle").length;
  return { agents, needsAttention, idle, busy: agents.length - needsAttention - idle };
}

function latestUse(recorded: number | undefined, agents: readonly AgentState[]): number | null {
  const times = agents.flatMap((a) => (a.lastEventTs ? [Date.parse(a.lastEventTs)] : []));
  if (recorded !== undefined) times.push(recorded);
  return times.length > 0 ? Math.max(...times) : null;
}

function projectLabels(paths: readonly string[]): Map<string, string> {
  const names = new Map(paths.map((path) => [path, path.split(/[/\\]/).filter(Boolean)]));
  const uses = new Map<string, number>();
  for (const parts of names.values()) {
    const name = parts.at(-1) ?? "";
    uses.set(name, (uses.get(name) ?? 0) + 1);
  }
  return new Map(
    [...names].map(([path, parts]) => {
      const isShared = (uses.get(parts.at(-1) ?? "") ?? 0) > 1;
      return [path, parts.slice(isShared ? -2 : -1).join("/") || path];
    }),
  );
}
