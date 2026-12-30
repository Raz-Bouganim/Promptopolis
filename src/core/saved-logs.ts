/** The logs of ended sessions that are still on disk. */
export interface SavedLogs {
  readonly sessions: number;
  readonly bytes: number;
}

export const NO_SAVED_LOGS: SavedLogs = { sessions: 0, bytes: 0 };

/** "12 ended sessions, 3.4 MB" */
export function savedLogsNote({ sessions, bytes }: SavedLogs): string {
  const size = bytes < 100_000 ? "under 0.1 MB" : `${(bytes / 1_000_000).toFixed(1)} MB`;
  return `${sessions} ended ${sessions === 1 ? "session" : "sessions"}, ${size}`;
}
