// The town: one building per project, from Claude Code's own history plus the agents running
// now. A building is derived, never stored; only the user's choices and its place are kept.

import type { Berths } from "./berths.ts";
import { mergeChecks, type CheckRun, type Checks } from "./checks.ts";
import type { LinkChoices } from "./links.ts";
import { projectSize, type ProjectSize } from "./project-size.ts";
import { agentList } from "./selectors.ts";
import { timeAgo } from "./text/duration.ts";
import { toolTarget } from "./text/tool-labels.ts";
import type { TrustChoices } from "./trust.ts";
import type { AgentState, AgentStatus, WorldState } from "./world.ts";

/** How many recent projects the town opens with. */
export const RECENT_PROJECT_LIMIT = 12;

/** A building with no agents and no session for this long reads as untouched. */
export const UNTOUCHED_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

/** A project Claude Code has a past session in. */
export interface ProjectRecord {
  readonly path: string;
  /** Epoch ms. */
  readonly lastUsed: number;
  /** How many of its sessions are in the history. */
  readonly sessions: number;
}

/** A Claude Code session running on this computer that Promptopolis didn't start. */
export interface OutsideSession {
  readonly id: string;
  readonly name: string;
  readonly project: string;
  /** Epoch ms. */
  readonly startedAt: number;
  readonly status: Extract<AgentStatus, "blocked" | "working" | "idle">;
  /** What it is blocked on, in Claude Code's words. */
  readonly waitingFor: string | null;
}

export interface OutsideReading {
  readonly sessions: readonly OutsideSession[];
  /** Epoch ms. */
  readonly readAt: number;
}

/** What is saved about the town, by project path. */
export interface TownChoices extends LinkChoices {
  readonly hidden: readonly string[];
  readonly added: readonly string[];
  readonly berths: Berths;
  readonly trust: TrustChoices;
  /** Projects whose own Claude settings agents may load. */
  readonly trusted: readonly string[];
}

export const NO_CHOICES: TownChoices = {
  hidden: [],
  added: [],
  berths: {},
  trust: {},
  trusted: [],
  joined: [],
  apart: [],
};

export interface TownPlace {
  /** The project's folder, which identifies it. */
  readonly project: string;
  /** The folder's name, with its parent's when two projects share one. */
  readonly label: string;
  /** Epoch ms, or `null` when no session is known. */
  readonly lastUsed: number | null;
  readonly size: ProjectSize;
}

export interface TownBuilding extends TownPlace {
  /** The agents still here; exited ones have left. */
  readonly agents: readonly AgentState[];
  readonly outside: readonly OutsideSession[];
  /** Blocked or erroring — waiting on you. */
  readonly needsAttention: number;
  /** Spawning, thinking, working, or waiting on background work. */
  readonly busy: number;
  readonly idle: number;
  /** The last test or build an agent ran here, or `null` when none is known. */
  readonly lastCheck: CheckRun | null;
  /** Where its island lies, or `null` until it has been given a place. */
  readonly berth: number | null;
}

export interface Town {
  readonly buildings: readonly TownBuilding[];
  /** Projects in the history that have no building, latest used first. */
  readonly elsewhere: readonly TownPlace[];
}

export interface BuildingNews {
  readonly kind: "attention" | "failed" | "quiet";
  readonly text: string;
}

/** What the town knows besides the agents running now. */
export interface TownRecords {
  /** Latest used first. */
  readonly history: readonly ProjectRecord[];
  readonly outside?: readonly OutsideSession[];
  /** From before this launch. */
  readonly checks?: Checks;
}

/**
 * Lays out the town. Order follows the history, not live activity, so a building never
 * moves while you look at it. A hidden project shows anyway while something runs in it.
 */
export function layOutTown(
  world: WorldState,
  { history, outside = [], checks = {} }: TownRecords,
  choices: TownChoices,
): Town {
  // An agent whose `agent.spawned` hasn't arrived has no project yet.
  const agentsByProject = groupByProject(agentList(world).filter((a) => a.project !== ""));
  const outsideByProject = groupByProject(outside);
  const hidden = new Set(choices.hidden);
  const shown = new Set(
    [
      ...history.slice(0, RECENT_PROJECT_LIMIT).map((p) => p.path),
      ...choices.added,
      ...agentsByProject.keys(),
      ...outsideByProject.keys(),
    ].filter(
      (path) =>
        !hidden.has(path) || outsideByProject.has(path) || agentsByProject.get(path)?.some(isHere),
    ),
  );

  const known = [...new Set([...history.map((p) => p.path), ...shown])];
  const labels = projectLabels(known);
  const records = new Map(history.map((p) => [p.path, p]));
  const lastChecks = mergeChecks(checks, world.checks);

  const place = (project: string): TownPlace => ({
    project,
    label: labels.get(project) ?? project,
    lastUsed: latestUse(records.get(project)?.lastUsed, agentsByProject.get(project) ?? []),
    size: projectSize(records.get(project)?.sessions ?? 0),
  });
  return {
    buildings: known
      .filter((path) => shown.has(path))
      .map((path) => ({
        ...place(path),
        ...occupants(agentsByProject.get(path) ?? [], outsideByProject.get(path) ?? []),
        lastCheck: lastChecks[path] ?? null,
        berth: choices.berths[path] ?? null,
      })),
    elsewhere: known.filter((path) => !shown.has(path)).map(place),
  };
}

/**
 * The history with the projects of running sessions brought up to date, so the town still
 * knows them, and when they were used, after the session ends. The order doesn't change.
 */
export function withOutsideUse(
  history: readonly ProjectRecord[],
  { sessions, readAt }: OutsideReading,
): ProjectRecord[] {
  const records = new Map(history.map((p) => [p.path, p]));
  for (const { project, status, startedAt } of sessions) {
    const used = status === "idle" ? startedAt : readAt;
    const known = records.get(project) ?? { path: project, lastUsed: 0, sessions: 1 };
    records.set(project, { ...known, lastUsed: Math.max(used, known.lastUsed) });
  }
  return [...records.values()];
}

export function isEmpty({ agents, outside }: TownBuilding): boolean {
  return agents.length === 0 && outside.length === 0;
}

/** Whether a building has stood without agents or sessions for a long time. */
export function isUntouched(building: TownBuilding, now: number): boolean {
  const { lastUsed } = building;
  return isEmpty(building) && lastUsed !== null && now - lastUsed > UNTOUCHED_AFTER_MS;
}

/** Whether nobody has used a project with Claude Code yet, as far as its history tells. */
export function isUnused(building: TownBuilding): boolean {
  return isEmpty(building) && building.lastUsed === null && building.lastCheck === null;
}

/** What a building has to say in a few words, the most urgent thing first. */
export function buildingNews(building: TownBuilding, now: number): BuildingNews {
  const { agents, outside, needsAttention, busy, idle, lastCheck, lastUsed } = building;
  if (needsAttention > 0) {
    const [only] = [...agents, ...outside].filter((a) => isWaitingForYou(a.status));
    const text =
      needsAttention === 1 && only ? `${only.name} needs you` : `${needsAttention} need you`;
    return { kind: "attention", text };
  }
  if (lastCheck?.ok === false) {
    const command = toolTarget("Bash", { command: lastCheck.command });
    return { kind: "failed", text: `${command} failed` };
  }
  if (busy > 0) return { kind: "quiet", text: `${busy} working` };
  if (idle > 0) return { kind: "quiet", text: `${idle} idle` };
  const text = lastUsed === null ? "no sessions yet" : `used ${timeAgo(now - lastUsed)}`;
  return { kind: "quiet", text };
}

export function hideProject(choices: TownChoices, path: string): TownChoices {
  return {
    ...choices,
    hidden: [...without(choices.hidden, path), path],
    added: without(choices.added, path),
  };
}

export function addProject(choices: TownChoices, path: string): TownChoices {
  return {
    ...choices,
    hidden: without(choices.hidden, path),
    added: [...without(choices.added, path), path],
  };
}

export function setTrusted(choices: TownChoices, path: string, isTrusted: boolean): TownChoices {
  const others = without(choices.trusted, path);
  return { ...choices, trusted: isTrusted ? [...others, path] : others };
}

function without(paths: readonly string[], path: string): string[] {
  return paths.filter((p) => p !== path);
}

function isHere(agent: AgentState): boolean {
  return agent.status !== "exited";
}

export function isWaitingForYou(status: AgentStatus): boolean {
  return status === "blocked" || status === "erroring";
}

function groupByProject<T extends { readonly project: string }>(
  items: readonly T[],
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    groups.set(item.project, [...(groups.get(item.project) ?? []), item]);
  }
  return groups;
}

function occupants(
  all: readonly AgentState[],
  outside: readonly OutsideSession[],
): Omit<TownBuilding, keyof TownPlace | "lastCheck" | "berth"> {
  const agents = all.filter(isHere);
  const statuses = [...agents, ...outside].map((a) => a.status);
  const needsAttention = statuses.filter(isWaitingForYou).length;
  const idle = statuses.filter((s) => s === "idle").length;
  return {
    agents,
    outside,
    needsAttention,
    idle,
    busy: statuses.length - needsAttention - idle,
  };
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
