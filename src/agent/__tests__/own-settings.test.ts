import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findOwnSettings, isTrustedInClaude } from "../own-settings.ts";

let home: string;
let project: string;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "own-settings-"));
  project = join(home, "code", "shop");
  mkdirSync(join(project, ".claude"), { recursive: true });
});

describe("findOwnSettings", () => {
  it("finds what loads from the folder and above, but not the user's own", () => {
    mkdirSync(join(home, ".claude"));
    writeFileSync(join(home, ".claude", "settings.json"), "{}");
    expect(findOwnSettings(project, home)).toEqual([]);

    writeFileSync(join(project, ".claude", "settings.json"), "{}");
    writeFileSync(join(project, ".mcp.json"), "{}");
    writeFileSync(join(home, "code", "CLAUDE.md"), "");
    expect(findOwnSettings(project, home)).toEqual([
      join(".claude", "settings.json"),
      ".mcp.json",
      join("..", "CLAUDE.md"),
    ]);
  });
});

describe("isTrustedInClaude", () => {
  const record = (): string => join(home, ".claude.json");
  const save = (projects: object): void => writeFileSync(record(), JSON.stringify({ projects }));

  it("counts a yes for the folder or one around it", () => {
    save({ [join(home, "code")]: { hasTrustDialogAccepted: true } });
    expect(isTrustedInClaude(project, record())).toBe(true);
    expect(isTrustedInClaude(join(home, "code-2"), record())).toBe(false);
  });

  it("counts nothing else", () => {
    expect(isTrustedInClaude(project, record())).toBe(false);
    save({ [project]: { hasTrustDialogAccepted: false } });
    expect(isTrustedInClaude(project, record())).toBe(false);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    writeFileSync(record(), "{ nope");
    expect(isTrustedInClaude(project, record())).toBe(false);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
