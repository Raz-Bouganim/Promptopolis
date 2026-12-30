import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { projectsFromSessions } from "../project-history.ts";
import { projectRoot } from "../project-root.ts";

let code: string;

beforeAll(() => {
  code = realpathSync(mkdtempSync(join(tmpdir(), "promptopolis-projects-")));
  mkdirSync(join(code, "api/packages/a"), { recursive: true });
  mkdirSync(join(code, "notes/drafts"), { recursive: true });
  const git = (...args: string[]): void => {
    const identity = ["-c", "user.name=t", "-c", "user.email=t@example.com"];
    execFileSync("git", [...identity, ...args], { cwd: join(code, "api"), stdio: "ignore" });
  };
  git("init");
  git("commit", "--allow-empty", "-m", "first");
  git("worktree", "add", "../api-fix");
});

describe("projectRoot", () => {
  it("maps subfolders and worktrees to the main checkout", () => {
    for (const folder of ["api", "api/packages/a", "api-fix"]) {
      expect(projectRoot(join(code, folder)), folder).toBe(join(code, "api"));
    }
  });

  it("doesn't take a folder's word for being a worktree", () => {
    const claimant = join(code, "claimant");
    mkdirSync(claimant);
    writeFileSync(join(claimant, ".git"), `gitdir: ${join(code, "api/.git/worktrees/api-fix")}\n`);
    expect(projectRoot(claimant)).toBe(claimant);
  });

  it("leaves a folder outside any repository as it is", () => {
    expect(projectRoot(join(code, "notes/drafts"))).toBe(join(code, "notes/drafts"));
  });
});

describe("projectsFromSessions", () => {
  it("makes one record per project, latest used first, skipping deleted folders", () => {
    const sessions = [
      { cwd: join(code, "api"), lastModified: 10 },
      { cwd: join(code, "notes"), lastModified: 20 },
      { cwd: join(code, "api-fix"), lastModified: 30 },
      { cwd: join(code, "deleted"), lastModified: 40 },
      { cwd: join(code, "api/.claude/worktrees/removed-copy"), lastModified: 25 },
      { lastModified: 50 },
    ];
    expect(projectsFromSessions(sessions)).toEqual([
      { path: join(code, "api"), lastUsed: 30, sessions: 3 },
      { path: join(code, "notes"), lastUsed: 20, sessions: 1 },
    ]);
  });
});
