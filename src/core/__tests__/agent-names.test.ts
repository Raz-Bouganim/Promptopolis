import { describe, expect, it } from "vitest";
import { isNameTaken, suggestedName } from "../agent-names.ts";
import type { PromptopolisEvent } from "../events.ts";
import { replay } from "../reducer.ts";
import { agentsOnMap } from "../selectors.ts";
import { initialWorld, type WorldState } from "../world.ts";

const envelope = {
  v: 1,
  ts: "2026-12-23T10:00:00.000Z",
  source: "agent",
  sessionId: null,
} as const;

function spawned(name: string, agentId = name, parentAgentId?: string): PromptopolisEvent {
  return {
    ...envelope,
    seq: 1,
    kind: "agent.spawned",
    agentId,
    name,
    agentClass: "Builder",
    cwd: `/${agentId}`,
    ...(parentAgentId ? { parentAgentId } : {}),
  };
}

const exited = (agentId: string): PromptopolisEvent => ({
  ...envelope,
  seq: 2,
  kind: "agent.exited",
  agentId,
  code: 0,
});

const world = (...events: PromptopolisEvent[]): WorldState => replay(events, initialWorld());

describe("agent names", () => {
  it("suggests a different name once one is in use", () => {
    expect(suggestedName(world())).toBe("Rowan");
    expect(suggestedName(world(spawned("rowan")))).toBe("Juniper");
  });

  it("does not suggest an exited agent's name, but lets you reuse it", () => {
    const w = world(spawned("Rowan"), exited("Rowan"));
    expect(suggestedName(w)).toBe("Juniper");
    expect(isNameTaken(w, "Rowan")).toBe(false);
  });

  it("matches a taken name regardless of case and spacing", () => {
    expect(isNameTaken(world(spawned("Rowan")), " rowan ")).toBe(true);
  });

  it("ignores subagents, which are named after their task", () => {
    expect(isNameTaken(world(spawned("Hazel", "sub-1", "P")), "Hazel")).toBe(false);
  });

  it("never runs out", () => {
    let w = world();
    const seen = new Set<string>();
    for (let i = 0; i < 30; i += 1) {
      const name = suggestedName(w);
      seen.add(name);
      w = replay([spawned(name)], w);
    }
    expect(seen.size).toBe(30);
  });
});

describe("agentsOnMap", () => {
  it("drops exited agents and other projects", () => {
    const w = world(spawned("a"), spawned("b"), spawned("c"), exited("b"));
    expect(agentsOnMap(w, null).map((a) => a.id)).toEqual(["a", "c"]);
    expect(agentsOnMap(w, "/a").map((a) => a.id)).toEqual(["a"]);
  });
});
