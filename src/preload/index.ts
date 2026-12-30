/**
 * Preload: the only bridge between renderer and main. Exposes a typed, minimal
 * surface on `window.promptopolis` — no raw ipcRenderer, no Node in the renderer.
 */

import { contextBridge, ipcRenderer } from "electron";
import type { PromptopolisEvent } from "../core/events.ts";
import {
  IPC,
  type FollowUpRequest,
  type PermissionAnswer,
  type PermissionAskEnvelope,
  type PromptopolisBridge,
  type SpawnRequest,
} from "../shared/ipc.ts";
import { MESSAGES_IPC } from "../shared/messages-ipc.ts";
import { branchBridge } from "./branch-bridge.ts";
import { reviewBridge } from "./review-bridge.ts";
import { runBridge } from "./run-bridge.ts";

const bridge: PromptopolisBridge = {
  branch: branchBridge,
  review: reviewBridge,
  run: runBridge,

  spawnAgent: (req: SpawnRequest) => ipcRenderer.invoke(IPC.spawnAgent, req),

  stopAgent: (agentId: string) => ipcRenderer.send(IPC.stopAgent, { agentId }),

  followUpAgent: (req: FollowUpRequest) => ipcRenderer.invoke(IPC.followUpAgent, req),

  worldSnapshot: () => ipcRenderer.invoke(IPC.worldSnapshot),

  onAgentEvent: (handler): (() => void) => {
    const listener = (_e: unknown, event: PromptopolisEvent): void => handler(event);
    ipcRenderer.on(IPC.agentEvent, listener);
    return () => ipcRenderer.off(IPC.agentEvent, listener);
  },

  onShowAgent: (handler): (() => void) => {
    const listener = (_e: unknown, agentId: string): void => handler(agentId);
    ipcRenderer.on(IPC.showAgent, listener);
    return () => ipcRenderer.off(IPC.showAgent, listener);
  },

  onPermissionAsk: (handler): (() => void) => {
    const listener = (_e: unknown, envelope: PermissionAskEnvelope): void => {
      // Ack only after the handler takes it without throwing. A crashed React
      // tree (handler throws, or never registered) sends no ack, and main
      // fails the ask closed rather than leaving the agent blocked forever.
      handler(envelope);
      ipcRenderer.send(IPC.permissionAck, { id: envelope.id });
    };
    ipcRenderer.on(IPC.permissionAsk, listener);
    return () => ipcRenderer.off(IPC.permissionAsk, listener);
  },

  answerPermission: (answer: PermissionAnswer) => ipcRenderer.send(IPC.permissionAnswer, answer),

  interruptAgent: (agentId: string) => ipcRenderer.send(IPC.interruptAgent, agentId),

  loadTown: () => ipcRenderer.invoke(IPC.loadTown),
  readOutsideSessions: () => ipcRenderer.invoke(IPC.outsideSessions),

  hideProject: (path: string) => ipcRenderer.invoke(IPC.hideProject, path),

  addProject: (path: string) => ipcRenderer.invoke(IPC.addProject, path),

  pickFolder: () => ipcRenderer.invoke(IPC.pickFolder),

  placeProjects: (paths) => ipcRenderer.invoke(IPC.placeProjects, paths),

  readUnpushed: (projects) => ipcRenderer.invoke(IPC.readUnpushed, projects),

  findLinks: (projects) => ipcRenderer.invoke(IPC.findLinks, projects),
  joinProjects: (a, b) => ipcRenderer.invoke(IPC.joinProjects, a, b),
  separateProjects: (a, b) => ipcRenderer.invoke(IPC.separateProjects, a, b),
  setTrust: (req) => ipcRenderer.invoke(IPC.setTrust, req),
  readOwnSettings: (folder) => ipcRenderer.invoke(IPC.readOwnSettings, folder),
  setTrusted: (req) => ipcRenderer.invoke(IPC.setTrusted, req),

  canBeCopied: (folder) => ipcRenderer.invoke(IPC.canBeCopied, folder),
  readCopies: (paths) => ipcRenderer.invoke(IPC.readCopies, paths),
  removeCopy: (path) => ipcRenderer.invoke(IPC.removeCopy, path),

  findFiles: (req) => ipcRenderer.invoke(MESSAGES_IPC.findFiles, req),
  readChoices: (req) => ipcRenderer.invoke(MESSAGES_IPC.readChoices, req),
  endedLogs: () => ipcRenderer.invoke(IPC.endedLogs),
  deleteEndedLogs: () => ipcRenderer.invoke(IPC.deleteEndedLogs),

  loadYou: () => ipcRenderer.invoke(IPC.loadYou),
  saveYou: (you) => ipcRenderer.invoke(IPC.saveYou, you),
  loadRoster: (folder) => ipcRenderer.invoke(IPC.loadRoster, folder),
  saveToRoster: (req) => ipcRenderer.invoke(IPC.saveToRoster, req),
};

contextBridge.exposeInMainWorld("promptopolis", bridge);
