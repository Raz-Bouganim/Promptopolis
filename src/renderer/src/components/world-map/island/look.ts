import type { ProjectSize } from "../../../../../core/project-size.ts";

/** `bare` before the first session, `overgrown` when nobody has come for a long time. */
export type Stage = "bare" | "tended" | "overgrown";

/** All that a project's island is drawn from. Plain data, so a worker can get it. */
export interface IslandLook {
  /** The path, which decides the island's shape and colors. */
  readonly project: string;
  readonly size: ProjectSize;
  readonly stage: Stage;
}

export function isSameLook(a: IslandLook, b: IslandLook): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
