import { existsSync } from "node:fs";
import { listSessions } from "@anthropic-ai/claude-agent-sdk";
import type { ProjectRecord } from "../core/town.ts";
import { projectRoot } from "./project-root.ts";

interface PastSession {
  readonly cwd?: string;
  readonly lastModified: number;
}

/** Every project in Claude Code's own session history that still exists, latest used first. */
export async function readProjectHistory(): Promise<ProjectRecord[]> {
  return projectsFromSessions(await listSessions());
}

export function projectsFromSessions(sessions: readonly PastSession[]): ProjectRecord[] {
  const lastUsedByFolder = latestBy(
    sessions.flatMap(({ cwd, lastModified }) => (cwd ? [[cwd, lastModified] as const] : [])),
  );
  const lastUsedByProject = latestBy(
    [...lastUsedByFolder]
      .filter(([folder]) => existsSync(folder))
      .map(([folder, lastUsed]) => [projectRoot(folder), lastUsed] as const),
  );
  return [...lastUsedByProject]
    .map(([path, lastUsed]) => ({ path, lastUsed }))
    .sort((a, b) => b.lastUsed - a.lastUsed);
}

function latestBy(entries: readonly (readonly [string, number])[]): Map<string, number> {
  const latest = new Map<string, number>();
  for (const [key, time] of entries) latest.set(key, Math.max(time, latest.get(key) ?? 0));
  return latest;
}
