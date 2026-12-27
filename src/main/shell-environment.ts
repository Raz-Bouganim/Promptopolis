import { spawn } from "node:child_process";
import { userInfo } from "node:os";
import { addAbortSignal } from "node:stream";

const TIMEOUT_MS = 10_000;

/** Around the output, because the user's shell can print a greeting too. */
const MARK = "__promptopolis_environment__";

/** They describe the shell that was asked, not the user's setup. */
const SHELL_ONLY = ["_", "OLDPWD", "PWD", "SHLVL", "PROMPTOPOLIS_APP", "ELECTRON_RUN_AS_NODE"];

/**
 * Gives this process the environment of the user's terminal. An app opened from the Dock starts
 * without it, so agents would miss tools such as `node`, and settings such as `CLAUDE_CONFIG_DIR`.
 *
 * @returns false when the user's shell fails or takes over 10 seconds to start
 */
export async function adoptShellEnvironment(): Promise<boolean> {
  const isFromTerminal = process.env["TERM"] !== undefined;
  const { shell } = userInfo();
  if (isFromTerminal || shell === null) return true;
  try {
    Object.assign(process.env, await readShellEnvironment(shell));
    return true;
  } catch (error) {
    console.error("[main] could not read the shell's environment", error);
    return false;
  }
}

/**
 * @param shell - path of a shell that takes `-i`, `-l` and `-c`, such as zsh, bash or fish
 * @throws when the shell doesn't answer
 */
export async function readShellEnvironment(shell: string): Promise<Record<string, string>> {
  // This app prints the environment itself: `env` can't show where a value with line breaks ends.
  const print = `"${MARK}" + JSON.stringify(process.env) + "${MARK}"`;
  const command = `/usr/bin/env ELECTRON_RUN_AS_NODE=1 "$PROMPTOPOLIS_APP" -p '${print}'`;
  const child = spawn(shell, ["-i", "-l", "-c", command], {
    env: { ...process.env, PROMPTOPOLIS_APP: process.execPath },
    stdio: ["ignore", "pipe", "ignore"],
  });
  child.once("error", (error) => child.stdout.destroy(error));
  addAbortSignal(AbortSignal.timeout(TIMEOUT_MS), child.stdout);

  let printed = "";
  try {
    for await (const text of child.stdout.setEncoding("utf8")) {
      printed += String(text);
      // Not at the end of the output: a program the start-up file leaves running keeps it open.
      if (printed.split(MARK).length > 2) break;
    }
  } finally {
    // An interactive shell ignores SIGTERM.
    child.kill("SIGKILL");
  }

  const [, json, rest] = printed.split(MARK);
  if (json === undefined || rest === undefined) {
    throw new Error(`${shell} didn't print its environment`);
  }
  const environment = JSON.parse(json) as Record<string, string>;
  return Object.fromEntries(
    Object.entries(environment).filter(([name]) => !SHELL_ONLY.includes(name)),
  );
}
