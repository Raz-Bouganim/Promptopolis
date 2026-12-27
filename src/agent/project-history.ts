import { existsSync } from "node:fs";
import { listSessions } from "@anthropic-ai/claude-agent-sdk";
import { originalOf } from "../core/copies.ts";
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
  const byFolder = merge(
    // A task's copy counts for its project, also once the copy is gone.
    sessions.flatMap(({ cwd, lastModified }) =>
      cwd ? [{ path: originalOf(cwd) ?? cwd, lastUsed: lastModified, sessions: 1 }] : [],
    ),
  );
  const byProject = merge(
    byFolder
      .filter(({ path }) => existsSync(path))
      .map((record) => ({ ...record, path: projectRoot(record.path) })),
  );
  return byProject.sort((a, b) => b.lastUsed - a.lastUsed);
}

/** One record for each path. */
function merge(records: readonly ProjectRecord[]): ProjectRecord[] {
  const merged = new Map<string, ProjectRecord>();
  for (const record of records) {
    const { path, lastUsed, sessions } = merged.get(record.path) ?? {
      path: record.path,
      lastUsed: 0,
      sessions: 0,
    };
    merged.set(path, {
      path,
      lastUsed: Math.max(lastUsed, record.lastUsed),
      sessions: sessions + record.sessions,
    });
  }
  return [...merged.values()];
}
