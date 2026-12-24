import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import type { PromptopolisEvent } from "../../core/events.ts";
import { serializeEvent } from "../../core/log.ts";
import { readPastChecks } from "../past-checks.ts";

function logOf(project: string, exitCode: number, at: string): string {
  const base = { v: 1, ts: at, source: "agent", sessionId: null, agentId: "a" };
  const call = { ...base, toolCallId: "t1" };
  const input = { command: "npm test" };
  return [
    { ...base, seq: 1, kind: "agent.spawned", name: "a", agentClass: "Builder", cwd: project },
    { ...call, seq: 2, kind: "tool.started", tool: "Bash", input },
    { ...call, seq: 3, kind: "tool.finished", ok: exitCode === 0, exitCode },
  ]
    .map((e) => serializeEvent(e as unknown as PromptopolisEvent))
    .join("");
}

it("finds each project's latest check, skipping a damaged log", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const dir = mkdtempSync(join(tmpdir(), "promptopolis-logs-"));
  writeFileSync(join(dir, "1.ndjson"), logOf("/api", 1, "2026-12-24T10:00:00.000Z"));
  writeFileSync(join(dir, "2.ndjson"), logOf("/api", 0, "2026-12-24T09:00:00.000Z"));
  writeFileSync(join(dir, "3.ndjson"), logOf("/web", 0, "2026-12-24T09:00:00.000Z"));
  writeFileSync(join(dir, "4.ndjson"), "not json\n{}\n");
  const checks = await readPastChecks(dir);
  expect(checks["/api"]?.ok).toBe(false);
  expect(checks["/web"]?.ok).toBe(true);
});

it("is empty before the first agent has run", async () => {
  expect(await readPastChecks(join(tmpdir(), "promptopolis-no-such-folder"))).toEqual({});
});
