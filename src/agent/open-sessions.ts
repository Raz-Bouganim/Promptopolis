// The sessions earlier launches left open. Their logs say which, and Claude Code keeps the
// sessions themselves.

import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { getSessionInfo } from "@anthropic-ai/claude-agent-sdk";
import type { PromptopolisEvent } from "../core/events.ts";
import { parseLog } from "../core/log.ts";
import { replay } from "../core/reducer.ts";
import { initialWorld } from "../core/world.ts";
import { EventLog } from "./event-log.ts";
import { readLogEnd } from "./log-end.ts";
import type { EventDraft } from "./translate.ts";

export const LOG_EXTENSION = ".ndjson";

export interface OpenSession {
  readonly agentId: string;
  readonly logPath: string;
  readonly events: readonly PromptopolisEvent[];
}

export function logPathOf(logsDir: string, agentId: string): string {
  return join(logsDir, agentId + LOG_EXTENSION);
}

/**
 * Every session in a folder of logs that can go on, oldest first. Call it only while none of
 * them runs: one without an ending is taken for cut off by a crash, and its log gets one.
 */
export async function readOpenSessions(logsDir: string): Promise<OpenSession[]> {
  // The folder doesn't exist until the first agent runs.
  const names = await readdir(logsDir).catch(() => []);
  const read = await Promise.all(
    names
      .filter((name) => name.endsWith(LOG_EXTENSION))
      .map(async (name) => {
        const agentId = basename(name, LOG_EXTENSION);
        const logPath = join(logsDir, name);
        try {
          const events = await openEvents(agentId, logPath);
          return events && { agentId, logPath, events };
        } catch (error) {
          console.warn(`[sessions] skipping unreadable ${logPath}`, error);
          return null;
        }
      }),
  );
  const startOf = ({ events }: OpenSession): string => events[0]?.ts ?? "";
  return read
    .filter((session) => session !== null)
    .sort((a, b) => startOf(a).localeCompare(startOf(b)));
}

/** @returns `null` when the session ended, never started, or Claude Code no longer has it */
async function openEvents(agentId: string, logPath: string): Promise<PromptopolisEvent[] | null> {
  const { last } = readLogEnd(logPath);
  if (last === null || (last.kind === "agent.exited" && last.agentId === agentId)) return null;
  const events = parseLog(await readFile(logPath, "utf8"));
  const agent = replay(events, initialWorld()).agents[agentId];
  if (!agent || agent.sessionId === null) return null;
  if ((await getSessionInfo(agent.sessionId)) === undefined) return null;
  if (agent.isSuspended) return events;
  const { sessionId } = agent;
  const ending = { kind: "agent.suspended", source: "system", agentId, sessionId } as const;
  return [...events, await appendToLog(logPath, ending)];
}

/** Adds one event to the log of a session that isn't running. */
export async function appendToLog(logPath: string, draft: EventDraft): Promise<PromptopolisEvent> {
  const log = new EventLog(logPath);
  const event = log.append(draft);
  await log.close();
  return event;
}
