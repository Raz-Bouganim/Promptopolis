import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { savedLogsNote } from "../../core/saved-logs.ts";
import { deleteLogs, measureLogs } from "../saved-logs.ts";

it("measures and deletes the logs that aren't needed, and nothing else", async () => {
  const dir = mkdtempSync(join(tmpdir(), "logs-"));
  const [ended, open, other] = ["a.ndjson", "b.ndjson", "notes.txt"].map((n) => join(dir, n));
  for (const path of [ended!, open!, other!]) writeFileSync(path, "12345");
  const isNeeded = (path: string): boolean => path === open;

  expect(await measureLogs(dir, isNeeded)).toEqual({ sessions: 1, bytes: 5 });
  expect(await deleteLogs(dir, isNeeded)).toEqual([ended]);
  expect([ended!, open!, other!].map((path) => existsSync(path))).toEqual([false, true, true]);
  expect(await measureLogs(join(dir, "missing"), isNeeded)).toEqual({ sessions: 0, bytes: 0 });
});

it("says how much there is", () => {
  expect(savedLogsNote({ sessions: 1, bytes: 900 })).toBe("1 ended session, under 0.1 MB");
  expect(savedLogsNote({ sessions: 12, bytes: 3_400_000 })).toBe("12 ended sessions, 3.4 MB");
});
