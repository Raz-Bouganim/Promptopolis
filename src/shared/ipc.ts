/**
 * The main <-> renderer contract. Shared by both sides so the channel names and
 * payloads stay in one place.
 */

import type { PromptopolisEvent } from "../core/events.ts";
import type { Checks } from "../core/checks.ts";
import type { Copies, RemoveCopyResult } from "../core/copies.ts";
import type { FoundLink } from "../core/links.ts";
import type { OwnSettings } from "../core/own-settings.ts";
import type { RosterDraft, RosterMember } from "../core/roster.ts";
import type { SavedLogs } from "../core/saved-logs.ts";
import type { Unpushed } from "../core/unpushed.ts";
import type { OutsideReading, ProjectRecord, TownChoices } from "../core/town.ts";
import type { Trust } from "../core/trust.ts";
import type { You } from "../core/you.ts";
import type { MessageExtras, MessagesBridge } from "./messages-ipc.ts";
import type { BranchBridge } from "./branch-ipc.ts";
import type { ReviewBridge } from "./review-ipc.ts";
import type { RunBridge } from "./run-ipc.ts";
import type { AskReply, PermissionAsk, PermissionDecision } from "./permissions.ts";

export type { PermissionAsk, PermissionDecision };

export interface SpawnRequest extends MessageExtras {
  name: string;
  agentClass: string;
  cwd: string;
  prompt: string;
  /** Works in its own copy of the project instead of the folder itself. */
  hasOwnCopy: boolean;
  /** Starts this roster member instead of a one-off. */
  rosterName?: string;
}

export interface SpawnResult {
  agentId: string;
  logPath: string;
  /** The project the agent's folder belongs to. */
  project: string;
}

/** A permission ask, tagged with a correlation id the renderer echoes back. */
export interface PermissionAskEnvelope {
  id: string;
  ask: PermissionAsk;
}

export interface PermissionAnswer extends AskReply {
  id: string;
}

export interface StopAgentRequest {
  agentId: string;
}

/** Another user turn for a live or idle agent. */
export interface FollowUpRequest extends MessageExtras {
  agentId: string;
  text: string;
}

export interface FollowUpResult {
  ok: boolean;
  /** Why the follow-up was rejected, when `ok` is false. */
  reason?: string;
}

export interface SaveToRosterRequest {
  draft: RosterDraft;
  /** The folder a `project` draft is saved in. */
  project: string | null;
}

export type SaveToRosterResult = { ok: true; file: string } | { ok: false; reason: string };

export interface PickedFolder {
  path: string;
  /** The project it belongs to. */
  project: string;
}

export interface SetTrustRequest {
  project: string;
  trust: Trust;
}

export interface SetTrustedRequest {
  project: string;
  isTrusted: boolean;
}

export interface TownData {
  history: ProjectRecord[];
  /** False when Claude Code's history couldn't be read, so `history` is empty. */
  isHistoryRead: boolean;
  choices: TownChoices;
  /** From the logs of earlier launches. */
  checks: Checks;
}

export const IPC = {
  /** renderer -> main, invoke */
  spawnAgent: "agent:spawn",
  /** renderer -> main, send: StopAgentRequest */
  stopAgent: "agent:stop",
  /** renderer -> main, send: agent id */
  interruptAgent: "agent:interrupt",
  /** renderer -> main, invoke: FollowUpRequest -> FollowUpResult */
  followUpAgent: "agent:followup",
  /** renderer -> main, invoke: returns every event from every known session log */
  worldSnapshot: "world:snapshot",
  /** main -> renderer, send: one PromptopolisEvent */
  agentEvent: "agent:event",
  /** main -> renderer, send: agent id, when the user clicks its notification */
  showAgent: "agent:show",
  /** main -> renderer, send: PermissionAskEnvelope */
  permissionAsk: "permission:ask",
  /** renderer -> main, send: { id } — "I received and displayed this ask".
   *  Sent by the preload the moment a handler accepts the envelope without
   *  throwing. Its absence within the deadline tells main the renderer is not
   *  fit to answer (crashed React, no listener) so the ask fails closed. */
  permissionAck: "permission:ack",
  /** renderer -> main, send: PermissionAnswer */
  permissionAnswer: "permission:answer",
  /** renderer -> main, invoke: TownData */
  loadTown: "town:load",
  /** renderer -> main, invoke: OutsideReading */
  outsideSessions: "town:outside-sessions",
  /** renderer -> main, invoke: project path -> TownChoices */
  hideProject: "town:hide",
  /** renderer -> main, invoke: project path -> TownChoices */
  addProject: "town:add",
  /** renderer -> main, invoke: opens the folder picker -> PickedFolder, or null */
  pickFolder: "folder:pick",
  /** renderer -> main, invoke: project paths -> TownChoices */
  placeProjects: "town:place",
  /** renderer -> main, invoke: project paths -> FoundLink[] */
  findLinks: "town:find-links",
  /** renderer -> main, invoke: project paths -> Unpushed */
  readUnpushed: "town:unpushed",
  /** renderer -> main, invoke: two project paths -> TownChoices */
  joinProjects: "town:join",
  /** renderer -> main, invoke: two project paths -> TownChoices */
  separateProjects: "town:separate",
  /** renderer -> main, invoke: SetTrustRequest -> TownChoices */
  setTrust: "town:trust",
  /** renderer -> main, invoke: folder -> OwnSettings */
  readOwnSettings: "settings:read",
  /** renderer -> main, invoke: SetTrustedRequest -> TownChoices */
  setTrusted: "settings:trust",
  /** renderer -> main, invoke: folder -> boolean */
  canBeCopied: "copy:possible",
  /** renderer -> main, invoke: copy paths -> Copies */
  readCopies: "copy:read",
  /** renderer -> main, invoke: copy path -> RemoveCopyResult */
  removeCopy: "copy:remove",
  /** renderer -> main, invoke: SavedLogs */
  endedLogs: "logs:ended",
  /** renderer -> main, invoke: nothing -> nothing */
  deleteEndedLogs: "logs:delete-ended",
  /** renderer -> main, invoke: You, or null before the user made a character */
  loadYou: "you:load",
  /** renderer -> main, invoke: You -> what was saved */
  saveYou: "you:save",
  /** renderer -> main, invoke: folder or null -> RosterMember[] */
  loadRoster: "roster:load",
  /** renderer -> main, invoke: SaveToRosterRequest -> SaveToRosterResult */
  saveToRoster: "roster:save",
} as const;

/** Shape exposed on `window.promptopolis` by the preload script. */
export interface PromptopolisBridge extends MessagesBridge {
  branch: BranchBridge;
  review: ReviewBridge;
  run: RunBridge;
  spawnAgent(req: SpawnRequest): Promise<SpawnResult>;
  stopAgent(agentId: string): void;
  /** Resume a live/idle agent's session with another user turn. */
  followUpAgent(req: FollowUpRequest): Promise<FollowUpResult>;
  /** Replay source: fold this through the reducer on mount so the world
   *  survives a renderer reload. */
  worldSnapshot(): Promise<PromptopolisEvent[]>;
  onAgentEvent(handler: (event: PromptopolisEvent) => void): () => void;
  /** The user clicked an agent's notification. */
  onShowAgent(handler: (agentId: string) => void): () => void;
  onPermissionAsk(handler: (envelope: PermissionAskEnvelope) => void): () => void;
  answerPermission(answer: PermissionAnswer): void;
  /** End the agent's current turn, keeping its session. */
  interruptAgent(agentId: string): void;
  loadTown(): Promise<TownData>;
  /** Rejects when Claude Code can't list them. */
  readOutsideSessions(): Promise<OutsideReading>;
  hideProject(path: string): Promise<TownChoices>;
  /** Adds the project a folder belongs to. */
  addProject(folder: string): Promise<TownChoices>;
  /** Lets the user pick a folder; `null` when they cancel. */
  pickFolder(): Promise<PickedFolder | null>;
  /** Gives projects that have no place in the sea one, and saves it. */
  placeProjects(paths: string[]): Promise<TownChoices>;
  /** Signs that some of these projects belong together. */
  findLinks(projects: readonly string[]): Promise<FoundLink[]>;
  readUnpushed(projects: readonly string[]): Promise<Unpushed>;
  joinProjects(a: string, b: string): Promise<TownChoices>;
  /** Also how the user turns a suggestion down. */
  separateProjects(a: string, b: string): Promise<TownChoices>;
  /** Also changes the project's agents that are already running. */
  setTrust(req: SetTrustRequest): Promise<TownChoices>;
  /** What the folder's project brings along for Claude Code, and whether agents load it. */
  readOwnSettings(folder: string): Promise<OwnSettings>;
  /** For agents that start or continue from then on. */
  setTrusted(req: SetTrustedRequest): Promise<TownChoices>;
  /** Whether a task in this folder can get its own copy. */
  canBeCopied(folder: string): Promise<boolean>;
  readCopies(paths: readonly string[]): Promise<Copies>;
  /** Refuses while the copy holds unsaved work or an agent uses it. */
  removeCopy(path: string): Promise<RemoveCopyResult>;
  endedLogs(): Promise<SavedLogs>;
  /** Leaves the logs of open sessions, and Claude Code's own history. */
  deleteEndedLogs(): Promise<void>;
  /** `null` until the user makes a character. */
  loadYou(): Promise<You | null>;
  saveYou(you: You): Promise<You>;
  /** The agents saved for a folder and for the user; only the user's for `null` or a folder
   *  they don't trust. */
  loadRoster(folder: string | null): Promise<RosterMember[]>;
  /** Writes a new agent file. */
  saveToRoster(req: SaveToRosterRequest): Promise<SaveToRosterResult>;
}
