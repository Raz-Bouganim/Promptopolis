import { describe, expect, it } from "vitest";
import type { PromptopolisEvent } from "../events.ts";
import { replay } from "../reducer.ts";
import { initialWorld, type WorldState } from "../world.ts";

function ev(
  fields: { seq: number; agentId: string; kind: PromptopolisEvent["kind"] } & Record<
    string,
    unknown
  >,
): PromptopolisEvent {
  return {
    v: 1,
    ts: `2026-12-20T07:00:${String(fields.seq).padStart(2, "0")}.000Z`,
    source: "agent",
    sessionId: "s-1",
    ...fields,
  } as unknown as PromptopolisEvent;
}

const P = "spike-1";
const C = "sub-toolu_1";

// Shape of a real background-subagent run (Agent SDK 0.3.348): the parent's
// Agent call returns at once, its turn ends, the child keeps working, then the
// parent resumes on the same stream once the child reports back.
const backgroundRun: PromptopolisEvent[] = [
  ev({
    seq: 1,
    agentId: P,
    kind: "agent.spawned",
    name: "spike",
    agentClass: "generalist",
    cwd: "/r",
    sessionId: null,
  }),
  ev({
    seq: 2,
    agentId: P,
    kind: "agent.prompt",
    source: "user",
    text: "use a subagent",
    sessionId: null,
  }),
  ev({ seq: 3, agentId: P, kind: "agent.session_started" }),
  ev({
    seq: 4,
    agentId: P,
    kind: "tool.started",
    toolCallId: "toolu_1",
    tool: "Agent",
    input: { description: "count" },
  }),
  ev({
    seq: 5,
    agentId: C,
    kind: "agent.spawned",
    name: "count",
    agentClass: "subagent",
    cwd: "/r",
    parentAgentId: P,
  }),
  ev({ seq: 6, agentId: C, kind: "agent.prompt", text: "count files" }),
  ev({
    seq: 7,
    agentId: C,
    kind: "tool.started",
    toolCallId: "toolu_2",
    tool: "Bash",
    input: { command: "ls" },
  }),
  ev({
    seq: 8,
    agentId: P,
    kind: "tool.finished",
    toolCallId: "toolu_1",
    ok: true,
    summary: "launched",
  }),
  ev({ seq: 9, agentId: P, kind: "agent.message", text: "Started it in the background." }),
  ev({ seq: 10, agentId: P, kind: "agent.turn_finished" }),
  ev({ seq: 11, agentId: C, kind: "tool.finished", toolCallId: "toolu_2", ok: true }),
  ev({ seq: 12, agentId: C, kind: "agent.message", text: "42 files" }),
  ev({ seq: 13, agentId: C, kind: "agent.exited", code: 0, reason: "completed" }),
  ev({ seq: 14, agentId: P, kind: "agent.session_started" }),
  ev({ seq: 15, agentId: P, kind: "agent.message", text: "The subagent found 42 files." }),
  ev({ seq: 16, agentId: P, kind: "agent.turn_finished" }),
  ev({ seq: 17, agentId: P, kind: "agent.stream_closed", source: "system" }),
];

const upTo = (seq: number): WorldState =>
  replay(
    backgroundRun.filter((e) => e.seq <= seq),
    initialWorld(),
  );

describe("tethered subagents", () => {
  it("keeps the parent waiting, not idle, when its turn ends with a subagent running", () => {
    expect(upTo(10).agents[P]!.status).toBe("waiting");
  });

  it("stays waiting after the subagent exits, until the parent itself speaks", () => {
    expect(upTo(13).agents[C]!.status).toBe("exited");
    expect(upTo(14).agents[P]!.status).toBe("waiting");
    expect(upTo(15).agents[P]!.status).toBe("thinking");
  });

  it("accepts the parent's resumed answer and goes idle once the stream closes", () => {
    expect(upTo(16).agents[P]!.status).toBe("waiting");
    const parent = upTo(17).agents[P]!;
    expect(parent.status).toBe("idle");
    expect(parent.transcript.at(-1)?.text).toBe("The subagent found 42 files.");
  });

  it("exits live subagents and their children with the parent", () => {
    const G = "sub-toolu_9";
    const world = replay(
      [
        ...backgroundRun.filter((e) => e.seq <= 10),
        ev({
          seq: 11,
          agentId: G,
          kind: "agent.spawned",
          name: "deep",
          agentClass: "subagent",
          cwd: "/r",
          parentAgentId: C,
        }),
        ev({
          seq: 12,
          agentId: P,
          kind: "agent.exited",
          source: "system",
          code: 0,
          reason: "stopped",
        }),
      ],
      initialWorld(),
    );
    for (const id of [C, G]) {
      const a = world.agents[id]!;
      expect(a.status).toBe("exited");
      expect(a.exitReason).toBe("parent exited");
      expect(a.activeTools).toEqual([]);
    }
  });

  it("leaves an already exited subagent's own exit reason alone", () => {
    const world = replay(
      [
        ...backgroundRun.filter((e) => e.seq <= 13),
        ev({
          seq: 14,
          agentId: P,
          kind: "agent.exited",
          source: "system",
          code: 0,
          reason: "stopped",
        }),
      ],
      initialWorld(),
    );
    expect(world.agents[C]!.exitReason).toBe("completed");
  });

  it("ends a subagent that never reported once the stream closes", () => {
    const world = replay(
      [
        ...backgroundRun.filter((e) => e.seq <= 10),
        ev({ seq: 11, agentId: P, kind: "agent.stream_closed", source: "system" }),
      ],
      initialWorld(),
    );
    expect(world.agents[P]!.status).toBe("idle");
    expect(world.agents[C]!.status).toBe("exited");
    expect(world.agents[C]!.exitReason).toBe("session ended");
  });

  it("keeps a background subagent alive through the parent's errored-result exit", () => {
    const world = replay(
      [
        ...backgroundRun.filter((e) => e.seq <= 9),
        ev({ seq: 10, agentId: P, kind: "agent.exited", code: 1, reason: "error_max_turns" }),
        ev({ seq: 11, agentId: C, kind: "agent.message", text: "still counting" }),
      ],
      initialWorld(),
    );
    expect(world.agents[P]!.status).toBe("exited");
    expect(world.agents[C]!.status).toBe("working");
  });

  it("ends a subagent that never reported when the parent gets its next prompt", () => {
    const world = replay(
      [
        ...backgroundRun.filter((e) => e.seq <= 10),
        ev({ seq: 11, agentId: P, kind: "agent.prompt", source: "user", text: "and now?" }),
      ],
      initialWorld(),
    );
    expect(world.agents[P]!.status).toBe("thinking");
    expect(world.agents[C]!.status).toBe("exited");
  });
});
