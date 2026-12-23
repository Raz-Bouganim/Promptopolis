/**
 * Electron main process. Creates the window and wires the IPC channels to a
 * single `AgentSupervisor`, which owns all the real work (agent processes,
 * event logs, permission asks).
 *
 * Deliberately thin: nothing in `src/agent` or `src/core` imports Electron, and
 * `AgentSupervisor` takes Electron in via a hooks object rather than importing
 * it — so swapping Electron for Tauri later means rewriting only this file,
 * `window-guards.ts` and the preload.
 */

import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { BrowserWindow, app, ipcMain } from "electron";
import {
  IPC,
  type FollowUpRequest,
  type FollowUpResult,
  type PermissionAnswer,
  type SpawnRequest,
  type SpawnResult,
  type StopAgentRequest,
} from "../shared/ipc.ts";
import { AgentSupervisor } from "./agent-supervisor.ts";
import { lockToAppPage } from "./window-guards.ts";

const isDev = !app.isPackaged;

// The app icon lives at the repo root, two levels up from the built `out/main/`.
const ICON_PATH = join(__dirname, "../../resources/icon.png");

const devServerUrl = isDev ? process.env["ELECTRON_RENDERER_URL"] : undefined;
const APP_URL = devServerUrl ?? pathToFileURL(join(__dirname, "../renderer/index.html")).href;

let mainWindow: BrowserWindow | null = null;

function rendererReady(): boolean {
  return mainWindow !== null && !mainWindow.isDestroyed();
}

function sendToRenderer(channel: string, payload: unknown): void {
  if (rendererReady()) mainWindow!.webContents.send(channel, payload);
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    backgroundColor: "#13201f",
    icon: ICON_PATH,
    webPreferences: {
      preload: join(__dirname, "../preload/index.cjs"),
      sandbox: true,
    },
  });

  lockToAppPage(win.webContents, APP_URL);

  win.on("closed", () => {
    // No renderer to answer encounters any more — fail them closed and end the
    // agents (also flushes each session log cleanly).
    supervisor.failAllAsks();
    supervisor.stopAll();
    if (mainWindow === win) mainWindow = null;
  });

  win.webContents.on("render-process-gone", () => {
    // The renderer crashed; the window is still up but nothing can answer an
    // encounter. Fail outstanding asks closed instead of hanging every blocked
    // agent until the window is closed by hand.
    supervisor.failAllAsks();
  });

  void win.loadURL(APP_URL);

  mainWindow = win;
}

const supervisor = new AgentSupervisor({
  send: sendToRenderer,
  rendererReady,
  // `app.getPath` is only valid after `whenReady`; this getter defers the call.
  get sessionsDir() {
    return join(app.getPath("userData"), "sessions");
  },
  agentEventChannel: IPC.agentEvent,
  permissionAskChannel: IPC.permissionAsk,
});

void app.whenReady().then(() => {
  // macOS takes the dock icon from the app bundle; in dev there is none yet.
  if (isDev) app.dock?.setIcon(ICON_PATH);
  createWindow();

  ipcMain.handle(IPC.spawnAgent, (_evt, req: SpawnRequest): SpawnResult => supervisor.spawn(req));

  ipcMain.on(IPC.permissionAck, (_evt, { id }: { id: string }) => {
    supervisor.ackAsk(id);
  });

  ipcMain.on(IPC.permissionAnswer, (_evt, answer: PermissionAnswer) => {
    supervisor.answer(answer.id, answer.decision);
  });

  ipcMain.on(IPC.stopAgent, (_evt, req: StopAgentRequest) => {
    supervisor.stop(req.agentId);
  });

  ipcMain.handle(IPC.followUpAgent, (_evt, req: FollowUpRequest): Promise<FollowUpResult> =>
    supervisor.followUp(req.agentId, req.text),
  );

  ipcMain.handle(IPC.worldSnapshot, () => supervisor.snapshot());

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  supervisor.failAllAsks();
  supervisor.stopAll();
  if (process.platform !== "darwin") app.quit();
});
