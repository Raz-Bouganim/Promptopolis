import { execFile } from "node:child_process";
import { promisify } from "node:util";

const TIMEOUT_MS = 15_000;

const run = promisify(execFile);

/** Runs git in a folder. Never takes a lock an agent's own git could be waiting for. */
export async function git(folder: string, ...args: string[]): Promise<string> {
  return (await gitOutput(folder, args)).trimEnd();
}

/**
 * Like `git`, with the output exactly as git wrote it.
 *
 * @param env - added to this process's own
 */
export async function gitOutput(
  folder: string,
  args: readonly string[],
  env: Readonly<Record<string, string>> = {},
): Promise<string> {
  const { stdout } = await run("git", ["--no-optional-locks", "-C", folder, ...args], {
    timeout: TIMEOUT_MS,
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, ...env },
  });
  return stdout;
}
