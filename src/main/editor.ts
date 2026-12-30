// Opens a file in the app the user chose. An editor that comes with a command line tool gets the
// line too; any other app gets the file.

import { spawn } from "node:child_process";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, join, sep } from "node:path";
import type { OpenFileRequest, OpenFileResult } from "../shared/review-ipc.ts";

/** An app that is still open after this long has started well. */
const START_LIMIT_MS = 3_000;

const TERMINALS = /^(terminal|iterm2?|ghostty|warp|kitty|alacritty|wezterm|hyper|tabby)$/i;

export interface Command {
  readonly program: string;
  readonly args: readonly string[];
}

/** Command line tools inside a Mac app that take `file:line`, and what goes before it. */
const LINE_TOOLS: readonly {
  toolIn: (app: string) => string | null;
  before: readonly string[];
}[] = [
  { toolIn: vsCodeTool, before: ["--goto"] },
  { toolIn: (app) => join(app, "Contents/MacOS/cli"), before: [] },
  { toolIn: (app) => join(app, "Contents/SharedSupport/bin/subl"), before: [] },
];

/** VS Code and every editor made from it say in this file what their tool is called. */
function vsCodeTool(app: string): string | null {
  const resources = join(app, "Contents/Resources/app");
  try {
    const product = JSON.parse(readFileSync(join(resources, "product.json"), "utf8")) as {
      applicationName?: unknown;
    };
    const { applicationName: name } = product;
    return typeof name === "string" ? join(resources, "bin", basename(name)) : null;
  } catch {
    // Another kind of app.
    return null;
  }
}

/** @returns "Cursor" for "/Applications/Cursor.app" */
export function appName(app: string): string {
  return basename(app, ".app");
}

/** Whether an app runs a file it is given, instead of showing it. */
export function isTerminal(name: string): boolean {
  return TERMINALS.test(name);
}

/**
 * @param app - `null` for the computer's own text editor
 * @returns `null` when nothing is chosen and the computer has no such default
 */
export function editorCommand(
  app: string | null,
  file: string,
  line: number,
  platform: NodeJS.Platform,
): Command | null {
  if (platform !== "darwin") return app === null ? null : { program: app, args: [file] };
  // Not the file's own default app, which would run a script.
  if (app === null) return { program: "/usr/bin/open", args: ["-t", file] };
  for (const { toolIn, before } of LINE_TOOLS) {
    const program = toolIn(app);
    if (program !== null && existsSync(program)) {
      return { program, args: [...before, `${file}:${line}`] };
    }
  }
  return { program: "/usr/bin/open", args: ["-a", app, file] };
}

export async function openInEditor(
  app: string | null,
  { root, path, line }: OpenFileRequest,
): Promise<OpenFileResult> {
  const file = fileIn(root, path);
  if (file === null) return { ok: false, reason: `${path} isn't there any more.` };
  if (app !== null && !existsSync(app)) {
    return { ok: false, reason: `${appName(app)} isn't there any more. Choose another editor.` };
  }
  const command = editorCommand(app, file, line, process.platform);
  if (command === null) return { ok: false, reason: "Choose an editor first." };
  const hasStarted = await start(command);
  return hasStarted ? { ok: true } : { ok: false, reason: `Your editor couldn't open ${path}.` };
}

/** @returns `null` unless it is a file inside `root`, also after following links */
function fileIn(root: string, path: string): string | null {
  try {
    const file = realpathSync(join(root, path));
    return file.startsWith(realpathSync(root) + sep) && statSync(file).isFile() ? file : null;
  } catch {
    return null;
  }
}

function start({ program, args }: Command): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn(program, args, { detached: true, stdio: "ignore" });
    const timer = setTimeout(() => resolve(true), START_LIMIT_MS);
    const settle = (hasStarted: boolean): void => {
      clearTimeout(timer);
      resolve(hasStarted);
    };
    child.once("error", (error) => {
      console.error(`[editor] could not start ${program}`, error);
      settle(false);
    });
    child.once("exit", (code) => settle(code === 0));
    child.unref();
  });
}
