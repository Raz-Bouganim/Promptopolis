import { statSync } from "node:fs";
import { ipcMain, type BrowserWindow } from "electron";
import { readProjectCommands } from "../agent/project-commands.ts";
import { projectRoot } from "../agent/project-root.ts";
import { isSameCommand } from "../core/run-commands.ts";
import {
  RUN_IPC,
  type ProjectCommands,
  type RunRequest,
  type SiteAction,
  type SiteBounds,
  type StartResult,
  type TerminalSize,
} from "../shared/run-ipc.ts";
import { SitePreview } from "./site-preview.ts";
import { startTerminalProcess } from "./terminal-process.ts";
import { Terminals } from "./terminals.ts";

export interface RunHooks {
  window: () => BrowserWindow | null;
  send: (channel: string, payload: unknown) => void;
  /** Whether a project's own code may run. Asked for every run. */
  isTrusted: (project: string) => boolean;
}

export interface RunTools {
  readonly terminals: Terminals;
  /** Call for every new window. */
  watch: (window: BrowserWindow) => void;
}

/** Terminals, a project's commands and the website preview, over IPC. */
export function handleRun({ window, send, isTrusted }: RunHooks): RunTools {
  const terminals = new Terminals({
    start: startTerminalProcess,
    onChange: (all) => send(RUN_IPC.terminals, all),
    onOutput: (output) => send(RUN_IPC.output, output),
  });
  const site = new SitePreview({
    window,
    projectOf: projectRoot,
    onChange: (state) => send(RUN_IPC.site, state),
    onAppKey: (key) => send(RUN_IPC.appKey, key),
  });

  const readCommands = (folder: string): ProjectCommands => ({
    commands: readProjectCommands(folder),
    isTrusted: isTrusted(projectRoot(folder)),
  });

  const run = ({ folder, command }: RunRequest): StartResult => {
    const now = readCommands(folder);
    if (!now.isTrusted) return refused("You haven't trusted this project yet.");
    // An agent can change a script between the moment it was shown and the click.
    const current = now.commands.find((c) => isSameCommand(c, command));
    if (!current) return refused("The command has changed. Look at it again before you run it.");
    return { ok: true, id: terminals.run(folder, current) };
  };

  ipcMain.handle(RUN_IPC.readCommands, (_evt, folder: string) => readCommands(folder));
  ipcMain.handle(RUN_IPC.runCommand, (_evt, req: RunRequest) =>
    starting(req.folder, () => run(req)),
  );
  ipcMain.handle(RUN_IPC.openShell, (_evt, folder: string) =>
    starting(folder, () => ({ ok: true, id: terminals.openShell(folder) })),
  );
  ipcMain.handle(RUN_IPC.listTerminals, () => terminals.list());
  ipcMain.on(RUN_IPC.attach, (_evt, id: string) => terminals.attach(id));
  ipcMain.on(RUN_IPC.detach, (_evt, id: string) => terminals.detach(id));
  ipcMain.on(RUN_IPC.shown, (_evt, id: string, count: number) => terminals.shown(id, count));
  ipcMain.on(RUN_IPC.type, (_evt, id: string, text: string) => terminals.type(id, text));
  ipcMain.on(RUN_IPC.resize, (_evt, id: string, size: TerminalSize) => terminals.resize(id, size));
  ipcMain.on(RUN_IPC.stop, (_evt, id: string) => terminals.stop(id));
  ipcMain.on(RUN_IPC.close, (_evt, id: string) => terminals.close(id));

  ipcMain.handle(RUN_IPC.openSite, (_evt, folder: string, url: string) => site.open(folder, url));
  ipcMain.on(RUN_IPC.placeSite, (_evt, bounds: SiteBounds | null) => site.place(bounds));
  ipcMain.on(RUN_IPC.siteAction, (_evt, action: SiteAction) => site.act(action));
  ipcMain.handle(RUN_IPC.readSite, () => site.read());

  return {
    terminals,
    watch: (opened) => {
      // The next page attaches again, and says where the site goes.
      const forgetPage = (): void => {
        terminals.detachAll();
        site.place(null);
      };
      opened.webContents.on("render-process-gone", forgetPage);
      opened.webContents.on("did-start-navigation", ({ isMainFrame, isSameDocument }) => {
        if (isMainFrame && !isSameDocument) forgetPage();
      });
      // Nobody would see that they still run.
      opened.on("close", () => site.close());
      opened.on("closed", () => terminals.closeAll());
    },
  };
}

function refused(reason: string): StartResult {
  return { ok: false, reason };
}

function starting(folder: string, start: () => StartResult): StartResult {
  if (!isFolder(folder)) return refused("Its folder is gone.");
  try {
    return start();
  } catch (error) {
    console.error(`[run] could not start in ${folder}`, error);
    return refused("It couldn't be started. Try opening Promptopolis again.");
  }
}

function isFolder(path: string): boolean {
  return statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;
}
