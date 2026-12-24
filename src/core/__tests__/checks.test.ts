import { describe, expect, it } from "vitest";
import { checkOutcome, mergeChecks } from "../checks.ts";
import type { PromptopolisEvent } from "../events.ts";
import { reduce, replay } from "../reducer.ts";
import { initialWorld } from "../world.ts";

describe("checkOutcome", () => {
  it("takes the exit code of a test or build at its word", () => {
    for (const command of [
      "npm test",
      "cd app && npm run build",
      "npx vitest run 2>&1",
      "tsc && npm test",
    ]) {
      expect(checkOutcome(command, 0), command).toBe(true);
      expect(checkOutcome(command, 1), command).toBe(false);
    }
  });

  it("can't tell when something else decides the exit code", () => {
    for (const command of [
      "npm test 2>&1 | tail -20",
      "npm test || true",
      "npm test; echo done",
      "npm test\necho done",
      "npm test &",
      "! npm test",
      "cd app && ! npm test",
      "if npm test; then echo ok; fi",
    ]) {
      expect(checkOutcome(command, 0), command).toBeNull();
      expect(checkOutcome(command, 1), command).toBeNull();
    }
  });

  it("doesn't blame the tests for another step's failure", () => {
    expect(checkOutcome("npm test && git push", 0)).toBe(true);
    expect(checkOutcome("npm test && git push", 1)).toBeNull();
  });

  it("can't tell from a command that was killed, missing or left running", () => {
    for (const code of [124, 127, 137, null]) expect(checkOutcome("npm test", code)).toBeNull();
  });

  it("ignores commands that check nothing", () => {
    for (const command of ["git status", "npm install", "grep 'npm test' README.md"]) {
      expect(checkOutcome(command, 1), command).toBeUndefined();
    }
  });
});

describe("the last check in the world", () => {
  let seq = 0;
  const ev = (agentId: string, kind: string, fields: object): PromptopolisEvent =>
    ({
      v: 1,
      seq: ++seq,
      ts: "2026-12-24T10:00:00.000Z",
      source: "agent",
      sessionId: null,
      agentId,
      kind,
      ...fields,
    }) as unknown as PromptopolisEvent;
  const run = (command: string, result: object, ts: string): PromptopolisEvent[] => {
    const toolCallId = `t${seq}`;
    return [
      ev("a", "tool.started", { toolCallId, tool: "Bash", input: { command } }),
      ev("a", "tool.finished", { toolCallId, ts, ...result }),
    ];
  };
  const spawned = replay(
    [
      ev("a", "agent.spawned", {
        name: "a",
        agentClass: "Builder",
        cwd: "/app/src",
        project: "/app",
      }),
    ],
    initialWorld(),
  );
  const failed = replay(
    run("npm test", { ok: false, exitCode: 1 }, "2026-12-24T10:05:00.000Z"),
    spawned,
  );

  it("belongs to the project, and a later pass clears it", () => {
    expect(failed.checks["/app"]).toEqual({
      command: "npm test",
      ok: false,
      at: "2026-12-24T10:05:00.000Z",
    });
    const passed = replay(
      run("npm test", { ok: true, exitCode: 0 }, "2026-12-24T10:06:00.000Z"),
      failed,
    );
    expect(passed.checks["/app"]?.ok).toBe(true);
  });

  it("isn't changed by a refused run, and is unknown while one is in the background", () => {
    const refused = replay(run("npm test", { ok: false }, "2026-12-24T10:06:00.000Z"), failed);
    expect(refused.checks).toEqual(failed.checks);
    const background = replay(run("npm test", { ok: true }, "2026-12-24T10:06:00.000Z"), failed);
    expect(background.checks["/app"]?.ok).toBeNull();
  });

  it("keeps the newest run, whatever order logs are read in", () => {
    const older = { "/app": { command: "npm test", ok: true, at: "2026-12-24T09:00:00.000Z" } };
    expect(mergeChecks(older, failed.checks)).toEqual(failed.checks);
    expect(mergeChecks(failed.checks, older)).toEqual(failed.checks);
  });

  it("outlives the agent", () => {
    const gone = reduce(failed, ev("a", "agent.exited", { code: 0 }));
    expect(gone.checks).toEqual(failed.checks);
  });
});
