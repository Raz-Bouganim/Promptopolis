import { chmodSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { userInfo } from "node:os";
import { dirname, join } from "node:path";
import type { IPty } from "node-pty";
import type { StartProcess, TerminalProcess } from "./terminals.ts";

/** They are about this app, and would make another Electron app start wrong. */
const OWN_VARIABLES = ["ELECTRON_RENDERER_URL", "ELECTRON_RUN_AS_NODE", "NODE_ENV_ELECTRON_VITE"];

const load = createRequire(import.meta.url);

/** Starts a program without a shell around it, so nothing in its arguments gets a meaning. */
export const startTerminalProcess: StartProcess = (folder, command, { cols, rows }) => {
  // Loaded when needed: without its binary for this computer, only terminals fail.
  const { spawn } = load("node-pty") as typeof import("node-pty");
  allowHelper();
  const { program, args } = command ?? userShell();
  const pty = spawn(program, [...args], {
    name: "xterm-256color",
    cwd: folder,
    cols,
    rows,
    env: terminalEnvironment(),
  });
  return asProcess(pty);
};

function asProcess(pty: IPty): TerminalProcess {
  return {
    onData: (handler) => void pty.onData(handler),
    onExit: (handler) => void pty.onExit(handler),
    write: (text) => pty.write(text),
    resize: (cols, rows) => {
      try {
        pty.resize(cols, rows);
      } catch (error) {
        // It just ended, and its exit hasn't been reported yet.
        console.warn(`[terminal] could not resize ${pty.pid}`, error);
      }
    },
    pause: () => pty.pause(),
    resume: () => pty.resume(),
    hangUp: () => signalGroup(pty.pid, "SIGHUP"),
    forceEnd: () => signalGroup(pty.pid, "SIGKILL"),
  };
}

/** The program leads a group with all it started, such as the server behind `npm run dev`. */
function signalGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal);
  } catch (error) {
    const isGone = (error as NodeJS.ErrnoException).code === "ESRCH";
    if (!isGone) console.error(`[terminal] could not end ${pid}`, error);
  }
}

function userShell(): { program: string; args: string[] } {
  const program = process.env["SHELL"] ?? userInfo().shell ?? "/bin/sh";
  // As the Terminal app on a Mac does.
  return { program, args: process.platform === "darwin" ? ["-l"] : [] };
}

function terminalEnvironment(): Record<string, string> {
  const own = Object.entries(process.env).filter(
    (entry): entry is [string, string] =>
      entry[1] !== undefined && !OWN_VARIABLES.includes(entry[0]),
  );
  return { ...Object.fromEntries(own), COLORTERM: "truecolor", TERM_PROGRAM: "Promptopolis" };
}

/** node-pty 1.1.0 ships the Mac program it starts others with as a file that can't run. */
function allowHelper(): void {
  if (process.platform !== "darwin") return;
  const root = dirname(load.resolve("node-pty/package.json"));
  const helper = join(root, "prebuilds", `darwin-${process.arch}`, "spawn-helper");
  const { mode } = statSync(helper);
  if ((mode & 0o111) === 0) chmodSync(helper, mode | 0o755);
}
