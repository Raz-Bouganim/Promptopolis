/** How much a project has been worked on, which decides the size of its island. */
export type ProjectSize = "small" | "medium" | "large";

const MEDIUM_FROM = 5;
const LARGE_FROM = 25;

/** @param sessions - Claude Code sessions still in its history */
export function projectSize(sessions: number): ProjectSize {
  if (sessions >= LARGE_FROM) return "large";
  return sessions >= MEDIUM_FROM ? "medium" : "small";
}
