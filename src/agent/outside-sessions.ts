import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { promisify } from "node:util";
import type { OutsideSession } from "../core/town.ts";
import { projectRoot } from "./project-root.ts";

const TIMEOUT_MS = 10_000;

const run = promisify(execFile);
const { resolve } = createRequire(import.meta.url);

/** One entry of `claude agents --json`, as far as it's used here. */
interface RunningSession {
  readonly cwd: string;
  readonly startedAt: number;
  readonly pid?: number;
  readonly id?: string;
  readonly sessionId?: string;
  readonly name?: string;
  /** Of the process: `busy`, `waiting` or `idle`. */
  readonly status?: string;
  /** Of a background session's task, such as `working`, `blocked` or `done`. */
  readonly state?: string;
  readonly waitingFor?: string;
}

/**
 * The Claude Code sessions running on this computer that Promptopolis didn't start.
 *
 * @param ownIds - session ids of Promptopolis's own agents, which Claude Code lists too
 * @throws when Claude Code can't list them, which its `disableAgentView` setting causes
 */
export async function readOutsideSessions(ownIds: ReadonlySet<string>): Promise<OutsideSession[]> {
  const { stdout } = await run(claudeBinary(), ["agents", "--json"], {
    cwd: homedir(),
    timeout: TIMEOUT_MS,
  });
  return outsideSessions(stdout, ownIds);
}

export function outsideSessions(json: string, ownIds: ReadonlySet<string>): OutsideSession[] {
  const listed: unknown = JSON.parse(json);
  if (!Array.isArray(listed)) throw new Error("claude agents --json didn't print a list");
  return listed
    .filter(isRunningSession)
    .filter((s) => s.sessionId === undefined || !ownIds.has(s.sessionId))
    .map((s) => ({
      id: s.sessionId ?? s.id ?? String(s.pid),
      name: s.name ?? "unnamed session",
      project: projectRoot(s.cwd),
      startedAt: s.startedAt,
      ...statusOf(s),
    }));
}

function statusOf(s: RunningSession): Pick<OutsideSession, "status" | "waitingFor"> {
  if (s.status === "waiting" || s.state === "blocked" || s.state === "failed") {
    return { status: "blocked", waitingFor: s.waitingFor ?? null };
  }
  // A background task can still be working while its process is idle between steps.
  const isWorking = s.status === "busy" || s.state === "working";
  return { status: isWorking ? "working" : "idle", waitingFor: null };
}

function isRunningSession(value: unknown): value is RunningSession {
  if (typeof value !== "object" || value === null) return false;
  const { cwd, startedAt } = value as Partial<RunningSession>;
  return typeof cwd === "string" && typeof startedAt === "number";
}

/** The program the Agent SDK runs agents with. An app opened from the Dock doesn't get the
 *  user's `PATH`, so looking up `claude` there is only the fallback. */
function claudeBinary(): string {
  const { platform, arch } = process;
  const file = platform === "win32" ? "claude.exe" : "claude";
  for (const build of [`${platform}-${arch}`, `${platform}-${arch}-musl`]) {
    try {
      return resolve(`@anthropic-ai/claude-agent-sdk-${build}/${file}`);
    } catch {
      // Not installed for this computer; try the next build.
    }
  }
  return "claude";
}
