import { existsSync } from "node:fs";
import { basename } from "node:path";
import { copyAround } from "../core/copies.ts";
import type { PromptopolisEvent } from "../core/events.ts";
import { replay } from "../core/reducer.ts";
import { initialWorld } from "../core/world.ts";
import type { SpawnAgentOptions } from "./session.ts";

export type Continuation =
  | { readonly ok: true; readonly options: Omit<SpawnAgentOptions, "prompt" | "logPath"> }
  | { readonly ok: false; readonly reason: string };

/** How to go on with a session, from its own log. `reason` is for the user. */
export function continuationOf(
  agentId: string,
  events: readonly PromptopolisEvent[],
): Continuation {
  const agent = replay(events, initialWorld()).agents[agentId];
  const startFolder = events
    .filter((e) => e.kind === "agent.spawned")
    .find((e) => e.agentId === agentId)?.cwd;
  if (!agent?.sessionId || startFolder === undefined || agent.status === "exited") {
    return { ok: false, reason: "Its session has ended." };
  }
  const copy = copyAround(agent.cwd);
  // Claude Code would go on in the project itself when the copy is missing.
  if (copy !== null && !existsSync(copy)) {
    return { ok: false, reason: "Its copy of the project is gone, so it can't go on." };
  }
  if (!existsSync(startFolder)) {
    return { ok: false, reason: `Its folder isn't there: ${startFolder}` };
  }
  return {
    ok: true,
    options: {
      agentId,
      name: agent.name,
      agentClass: agent.agentClass,
      ...(agent.rosterName !== null && { rosterName: agent.rosterName }),
      cwd: startFolder,
      ...(copy !== null && { copyName: basename(copy) }),
      project: agent.project,
      resume: agent.sessionId,
    },
  };
}
