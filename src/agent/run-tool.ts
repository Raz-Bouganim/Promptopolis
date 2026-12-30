import { execFile } from "node:child_process";
import { existsSync } from "node:fs";

/** Hooks of the user's own, such as a test run before a push, can take minutes. */
const TIMEOUT_MS = 10 * 60_000;

/** Nobody could answer a question in a terminal that isn't there. */
const NO_QUESTIONS = {
  GIT_TERMINAL_PROMPT: "0",
  GH_PROMPT_DISABLED: "1",
  GH_NO_UPDATE_NOTIFIER: "1",
  NO_COLOR: "1",
};

export type ToolResult =
  | { readonly ok: true; readonly output: string }
  | {
      readonly ok: false;
      /** `null` when it was cut off. */
      readonly exitCode: number | "not-installed" | null;
      /** What it printed about the failure. */
      readonly message: string;
    };

export interface RunOptions {
  readonly folder: string;
  readonly input?: string;
  readonly env?: Readonly<Record<string, string>>;
}

/** Runs a program without a shell, in a folder, with the user's own setup and sign-in. */
export function runTool(
  program: string,
  args: readonly string[],
  { folder, input, env }: RunOptions,
): Promise<ToolResult> {
  return new Promise((resolve) => {
    const child = execFile(
      program,
      args,
      {
        cwd: folder,
        env: { ...process.env, ...NO_QUESTIONS, ...env },
        timeout: TIMEOUT_MS,
        maxBuffer: 64 * 1024 * 1024,
      },
      (error, stdout, stderr) => {
        if (error === null) return resolve({ ok: true, output: stdout.trimEnd() });
        // A missing folder gives the same error as a missing program.
        const isMissing = error.code === "ENOENT" && existsSync(folder);
        const exitCode = typeof error.code === "number" ? error.code : null;
        resolve({
          ok: false,
          exitCode: isMissing ? "not-installed" : exitCode,
          message: failureText(stderr) || failureText(stdout) || error.message,
        });
      },
    );
    // It may end without reading what it is given.
    child.stdin?.on("error", () => {});
    child.stdin?.end(input);
  });
}

const LINES_KEPT = 20;

/** The end of what was printed, without git's advice on commands to type. */
function failureText(printed: string): string {
  const lines = printed.split("\n").filter((line) => !line.startsWith("hint:"));
  return lines.join("\n").trim().split("\n").slice(-LINES_KEPT).join("\n");
}
