import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { knownClasses } from "../../core/agent-class/registry.ts";
import type { RosterDraft } from "../../core/roster.ts";
import { parseAgentFile } from "../agent-file.ts";
import { readRoster, saveToRoster } from "../roster.ts";

let home: string;
let repo: string;

beforeEach(() => {
  const root = mkdtempSync(join(tmpdir(), "roster-"));
  home = join(root, "home");
  repo = join(root, "repo");
  mkdirSync(join(repo, ".git"), { recursive: true });
});

function put(file: string, content: string): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

const agent = (name: string, description = "d"): string =>
  `---\nname: ${name}\ndescription: ${description}\n---\nDo it.\n`;

const draft: RosterDraft = {
  name: "Rowan: no",
  description: 'Use when: "reviewing" # always',
  instructions: "Be kind.",
  agentClass: "Lookout",
  scope: "project",
};

describe("parseAgentFile", () => {
  it("reads tools as a string or a list, without their specifiers", () => {
    const tools = (value: string): readonly string[] | null | undefined =>
      parseAgentFile(`---\nname: a\ndescription: d\ntools: ${value}\n---\n`)?.limits.allowed;
    expect(tools("Read, Bash(git log *, git show), Grep")).toEqual(["Read", "Bash", "Grep"]);
    expect(tools("[Read, Grep]")).toEqual(["Read", "Grep"]);
    expect(tools("\n  - Read\n  - Bash(ls)")).toEqual(["Read", "Bash"]);
    expect(tools('"*"')).toBeNull();
  });

  it("takes a header that isn't valid YAML, as Claude Code does", () => {
    const parsed = parseAgentFile(
      '---\nname: a\ndescription: Use when: x. user: "hi"\ntools: Read, Grep\n---\n',
    );
    expect(parsed).toMatchObject({
      description: 'Use when: x. user: "hi"',
      agentClass: "Lookout",
    });
  });

  it("skips files that aren't agents", () => {
    for (const content of ["# Notes", "---\nname: a\n---\n", agent("a:b"), agent("-a"), ""]) {
      expect(parseAgentFile(content)).toBeNull();
    }
  });
});

describe("readRoster", () => {
  it("finds the user's own and the project's, up to the repository's root", () => {
    put(join(home, "agents", "own.md"), agent("Own"));
    put(join(repo, ".claude/agents/deep/er.md"), agent("Root"));
    put(join(repo, "packages/a/.claude/agents/near.md"), agent("Near"));
    put(join(dirname(repo), ".claude/agents/outside.md"), agent("Outside"));
    const found = readRoster(join(repo, "packages/a"), home);
    expect(found.map((m) => [m.name, m.scope])).toEqual([
      ["Near", "project"],
      ["Own", "yours"],
      ["Root", "project"],
    ]);
    expect(readRoster(null, home).map((m) => m.name)).toEqual(["Own"]);
  });

  it("lets the nearest file win a name", () => {
    put(join(home, "agents", "a.md"), agent("A", "home"));
    put(join(repo, ".claude/agents/a.md"), agent("A", "root"));
    put(join(repo, "sub/.claude/agents/a.md"), agent("A", "sub"));
    expect(readRoster(join(repo, "sub"), home)).toMatchObject([{ description: "sub" }]);
  });

  it("is empty without any files", () => {
    expect(readRoster(repo, home)).toEqual([]);
  });
});

describe("saveToRoster", () => {
  it("writes a file that reads back the same", () => {
    const saved = saveToRoster({ ...draft, name: "Rowan" }, repo, "rowan", home);
    const file = join(repo, ".claude/agents/rowan.md");
    expect(saved).toEqual({ ok: true, file });
    expect(readFileSync(file, "utf8")).toMatch(/---\n\nBe kind\.\n$/);
    expect(readRoster(repo, home)).toMatchObject([
      { name: "Rowan", description: draft.description, agentClass: "Lookout", scope: "project" },
    ]);
  });

  it("keeps each role", () => {
    for (const agentClass of knownClasses()) {
      saveToRoster({ ...draft, name: agentClass, agentClass }, repo, "x", home);
    }
    const found = readRoster(repo, home);
    expect(found).toHaveLength(2);
    expect(found.every((m) => m.agentClass === m.name)).toBe(true);
  });

  it("still reads an agent saved with a former class, with the tools its file gives it", () => {
    put(
      join(home, "agents", "ivy.md"),
      "---\nname: Ivy\ndescription: d\ntools: Bash, Read\npromptopolisClass: Runner\n---\n",
    );
    expect(readRoster(null, home)).toMatchObject([
      { name: "Ivy", agentClass: "Worker", limits: { allowed: ["Bash", "Read"] } },
    ]);
  });

  it("never replaces a file", () => {
    const taken = join(home, "agents", "agent.md");
    put(taken, "mine");
    const saved = saveToRoster({ ...draft, name: "רוני", scope: "yours" }, null, "agent", home);
    expect(saved).toEqual({ ok: true, file: join(home, "agents", "agent-2.md") });
    expect(readFileSync(taken, "utf8")).toBe("mine");
  });

  it("says why it didn't save", () => {
    expect(saveToRoster(draft, repo, "x", home).ok).toBe(false);
    expect(saveToRoster({ ...draft, name: "Rowan" }, null, "x", home).ok).toBe(false);
    saveToRoster({ ...draft, name: "Rowan" }, repo, "x", home);
    expect(saveToRoster({ ...draft, name: "rowan" }, repo, "y", home).ok).toBe(false);
  });
});
