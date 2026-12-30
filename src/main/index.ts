/**
 * Electron main process. Creates the window and wires the IPC channels to a
 * single `AgentSupervisor`, which owns all the real work (agent processes,
 * event logs, permission asks).
 *
 * Deliberately thin: nothing in `src/agent` or `src/core` imports Electron, and
 * `AgentSupervisor` takes Electron in via a hooks object rather than importing
 * it — so swapping Electron for Tauri later means rewriting only this file,
 * `site-preview.ts`, `window-guards.ts`, `notify.ts`, the `*-handlers.ts` and the preload.
 */

import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { BrowserWindow, app, dialog, ipcMain } from "electron";
import { findOwnSettings } from "../agent/own-settings.ts";
import { readOutsideSessions } from "../agent/outside-sessions.ts";
import { readPastChecks } from "../agent/past-checks.ts";
import { findProjectLinks } from "../agent/project-links.ts";
import { readProjectHistory } from "../agent/project-history.ts";
import { projectRoot } from "../agent/project-root.ts";
import { readRoster, saveToRoster } from "../agent/roster.ts";
import { canBeCopied, readCopies } from "../agent/task-copies.ts";
import { readUnpushed } from "../agent/unpushed-commits.ts";
import type { RemoveCopyResult } from "../core/copies.ts";
import { joinProjects, separateProjects } from "../core/links.ts";
import { withBerths } from "../core/berths.ts";
import type { OwnSettings } from "../core/own-settings.ts";
import {
  addProject,
  hideProject,
  setTrusted,
  type OutsideReading,
  type TownChoices,
} from "../core/town.ts";
import { isTrust, trustIn } from "../core/trust.ts";
import { introduction, youFrom, type You } from "../core/you.ts";
import {
  IPC,
  type FollowUpRequest,
  type FollowUpResult,
  type PermissionAnswer,
  type PickedFolder,
  type SaveToRosterRequest,
  type SaveToRosterResult,
  type SetTrustRequest,
  type SetTrustedRequest,
  type SpawnRequest,
  type SpawnResult,
  type StopAgentRequest,
  type TownData,
} from "../shared/ipc.ts";
import { AgentSupervisor } from "./agent-supervisor.ts";
import { Alerts } from "./alerts.ts";
import { messageExtras } from "./message-extras.ts";
import { handleMessages } from "./message-handlers.ts";
import { handleBranchChannels } from "./branch-handlers.ts";
import { notify } from "./notify.ts";
import { isTrusted } from "./project-trust.ts";
import { handleReview } from "./review-handlers.ts";
import { handleRun } from "./run-handlers.ts";
import { readSavedJson, writeSavedJson } from "./saved-json.ts";
import { adoptShellEnvironment } from "./shell-environment.ts";
import { slug } from "./spawn-id.ts";
import { readTownChoices, writeTownChoices } from "./town-choices.ts";
import { lockToAppPage } from "./window-guards.ts";

const isDev = !app.isPackaged;

/** Bounds the wait for agents to stop when the user quits. */
const QUIT_LIMIT_MS = 3_000;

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
    backgroundColor: "#22304a",
    icon: ICON_PATH,
    webPreferences: {
      preload: join(__dirname, "../preload/index.cjs"),
      sandbox: true,
    },
  });

  lockToAppPage(win.webContents, APP_URL);
  run.watch(win);

  win.on("focus", () => alerts.clear());

  win.on("closed", () => {
    // No renderer to answer encounters any more.
    supervisor.suspendAll();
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

function showWindow(): void {
  if (!rendererReady()) return;
  if (mainWindow!.isMinimized()) mainWindow!.restore();
  mainWindow!.show();
}

function showAgent(agentId: string): void {
  showWindow();
  sendToRenderer(IPC.showAgent, agentId);
}

const alerts = new Alerts({
  isUserLooking: () => rendererReady() && mainWindow!.isFocused(),
  notify: (alert) => notify(alert, () => showAgent(alert.agentId)),
  setBadge: (count) => app.setBadgeCount(count),
});

const supervisor = new AgentSupervisor({
  send: sendToRenderer,
  rendererReady,
  // `app.getPath` is only valid after `whenReady`; this getter defers the call.
  get sessionsDir() {
    return sessionsDir();
  },
  introduction: () => introduction(loadYou()),
  trustIn: (project) => trustIn(readTownChoices(townFile()).trust, project),
  isTrusted: (project) => isTrusted(project, townFile()),
  onEvent: (event) => alerts.observe(event),
  agentEventChannel: IPC.agentEvent,
  permissionAskChannel: IPC.permissionAsk,
});

const run = handleRun({
  window: () => (rendererReady() ? mainWindow : null),
  send: sendToRenderer,
  isTrusted: (project) => isTrusted(project, townFile()),
});

function removeCopy(path: string): Promise<RemoveCopyResult> | RemoveCopyResult {
  if (run.terminals.isRunningIn(path)) {
    return { ok: false, reason: "A terminal still runs in it. Close it in the Run view first." };
  }
  return supervisor.removeCopy(path);
}

async function loadTown(): Promise<TownData> {
  const choices = withoutMissingFolders(readTownChoices(townFile()));
  const checks = await readPastChecks(sessionsDir()).catch((error: unknown) => {
    console.error("[town] could not read earlier logs", error);
    return {};
  });
  try {
    return { history: await readProjectHistory(), isHistoryRead: true, choices, checks };
  } catch (error) {
    console.error("[town] could not read the project history", error);
    return { history: [], isHistoryRead: false, choices, checks };
  }
}

function changeTown(change: (choices: TownChoices) => TownChoices): TownChoices {
  const choices = change(readTownChoices(townFile()));
  writeTownChoices(townFile(), choices);
  return withoutMissingFolders(choices);
}

function setTrust({ project, trust }: SetTrustRequest): TownChoices {
  if (!isTrust(trust)) throw new Error("unknown trust setting");
  const choices = changeTown((town) => ({ ...town, trust: { ...town.trust, [project]: trust } }));
  supervisor.setTrust(project, trust);
  return choices;
}

function readOwnSettings(folder: string): OwnSettings {
  return { files: findOwnSettings(folder), isTrusted: isTrusted(projectRoot(folder), townFile()) };
}

async function pickFolder(): Promise<PickedFolder | null> {
  const { filePaths } = await dialog.showOpenDialog({ properties: ["openDirectory"] });
  const [path] = filePaths;
  return path === undefined ? null : { path, project: projectRoot(path) };
}

/** Only for display: a folder on an unplugged drive comes back with the drive. */
function withoutMissingFolders({ added, ...others }: TownChoices): TownChoices {
  return { ...others, added: added.filter((path) => existsSync(path)) };
}

function loadYou(): You | null {
  return youFrom(readSavedJson(youFile()));
}

function saveYou(sent: unknown): You {
  const you = youFrom(sent);
  if (!you) throw new Error("a character needs a name");
  writeSavedJson(youFile(), you);
  return you;
}

function youFile(): string {
  return join(app.getPath("userData"), "you.json");
}

function sessionsDir(): string {
  return join(app.getPath("userData"), "sessions");
}

function townFile(): string {
  return join(app.getPath("userData"), "town.json");
}

function warnAboutTools(): void {
  void dialog.showMessageBox({
    type: "warning",
    message: "Promptopolis couldn't read your terminal's settings",
    detail:
      "Agents may not find tools such as git or node. Check that a new terminal window opens without errors, then open Promptopolis again.",
  });
}

async function restoreSessions(): Promise<void> {
  try {
    alerts.restore(await supervisor.restore());
  } catch (error) {
    console.error("[sessions] could not restore earlier sessions", error);
  }
}

// Two instances would each take the other's running sessions for ones a crash cut off.
if (!app.requestSingleInstanceLock()) {
  console.error("Promptopolis is already open. Quit it first, or pass another --user-data-dir.");
  app.exit();
}
app.on("second-instance", showWindow);

void app.whenReady().then(async () => {
  // macOS takes the dock icon from the app bundle; in dev there is none yet.
  if (isDev) app.dock?.setIcon(ICON_PATH);

  // Before the window, because all it asks for depends on this.
  const hasShellEnvironment = await adoptShellEnvironment();
  const restored = restoreSessions();
  createWindow();
  if (!hasShellEnvironment) warnAboutTools();

  ipcMain.handle(IPC.spawnAgent, async (_evt, req: SpawnRequest): Promise<SpawnResult> => {
    // Until then, a running session would be taken for one a crash cut off.
    await restored;
    return supervisor.spawn({ ...req, ...messageExtras(req) });
  });

  ipcMain.on(IPC.permissionAck, (_evt, { id }: { id: string }) => {
    supervisor.ackAsk(id);
  });

  ipcMain.on(IPC.permissionAnswer, (_evt, answer: PermissionAnswer) => {
    supervisor.answer(answer);
  });

  ipcMain.on(IPC.stopAgent, (_evt, req: StopAgentRequest) => {
    supervisor.stop(req.agentId).catch((error: unknown) => {
      console.error(`[agent] could not end ${req.agentId}`, error);
    });
  });

  ipcMain.on(IPC.interruptAgent, (_evt, agentId: string) => {
    supervisor.interrupt(agentId);
  });

  ipcMain.handle(IPC.followUpAgent, (_evt, req: FollowUpRequest): Promise<FollowUpResult> =>
    supervisor.followUp(req.agentId, req.text, messageExtras(req)),
  );

  ipcMain.handle(IPC.worldSnapshot, async () => {
    await restored;
    return supervisor.snapshot();
  });

  handleMessages(supervisor);

  ipcMain.handle(IPC.loadTown, loadTown);
  ipcMain.handle(IPC.outsideSessions, async (): Promise<OutsideReading> => ({
    sessions: await readOutsideSessions(supervisor.sessionIds()),
    readAt: Date.now(),
  }));
  ipcMain.handle(IPC.hideProject, (_evt, path: string) =>
    changeTown((choices) => hideProject(choices, path)),
  );
  ipcMain.handle(IPC.addProject, (_evt, path: string) =>
    changeTown((choices) => addProject(choices, projectRoot(path))),
  );
  ipcMain.handle(IPC.pickFolder, pickFolder);
  ipcMain.handle(IPC.placeProjects, (_evt, paths: string[]) =>
    changeTown((choices) => ({ ...choices, berths: withBerths(choices.berths, paths) })),
  );
  ipcMain.handle(IPC.findLinks, (_evt, projects: string[]) => findProjectLinks(projects));
  ipcMain.handle(IPC.readUnpushed, (_evt, projects: string[]) => readUnpushed(projects));
  ipcMain.handle(IPC.joinProjects, (_evt, a: string, b: string) =>
    changeTown((choices) => joinProjects(choices, a, b)),
  );
  ipcMain.handle(IPC.separateProjects, (_evt, a: string, b: string) =>
    changeTown((choices) => separateProjects(choices, a, b)),
  );
  ipcMain.handle(IPC.setTrust, (_evt, req: SetTrustRequest) => setTrust(req));

  ipcMain.handle(IPC.readOwnSettings, (_evt, folder: string) => readOwnSettings(folder));
  ipcMain.handle(IPC.setTrusted, (_evt, { project, isTrusted }: SetTrustedRequest) =>
    changeTown((choices) => setTrusted(choices, project, isTrusted)),
  );

  ipcMain.handle(IPC.canBeCopied, (_evt, folder: string) => canBeCopied(folder));
  ipcMain.handle(IPC.readCopies, (_evt, paths: string[]) => readCopies(paths));
  ipcMain.handle(IPC.removeCopy, (_evt, path: string) => removeCopy(path));

  handleReview(join(app.getPath("userData"), "editor.json"));

  ipcMain.handle(IPC.endedLogs, () => supervisor.endedLogs());
  ipcMain.handle(IPC.deleteEndedLogs, () => supervisor.deleteEndedLogs());

  ipcMain.handle(IPC.loadYou, loadYou);
  ipcMain.handle(IPC.saveYou, (_evt, you: unknown) => saveYou(you));
  ipcMain.handle(IPC.loadRoster, (_evt, folder: string | null) =>
    readRoster(folder !== null && isTrusted(projectRoot(folder), townFile()) ? folder : null),
  );
  ipcMain.handle(
    IPC.saveToRoster,
    (_evt, { draft, project }: SaveToRosterRequest): SaveToRosterResult =>
      saveToRoster(draft, project, slug(draft.name)),
  );

  handleBranchChannels();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  supervisor.suspendAll();
  if (process.platform !== "darwin") app.quit();
});

app.on("will-quit", (event) => {
  event.preventDefault();
  const limit = new Promise((resolve) => setTimeout(resolve, QUIT_LIMIT_MS));
  // Not `quit`, which does nothing when called this early.
  void Promise.race([supervisor.settled(), limit]).then(() => app.exit());
});
