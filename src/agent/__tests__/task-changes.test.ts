import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Changes } from "../../core/changes.ts";
import { readChanges } from "../task-changes.ts";

let project: string;
let copy: string;

function git(folder: string, ...args: string[]): string {
  const identity = ["-c", "user.name=t", "-c", "user.email=t@example.com"];
  return execFileSync("git", [...identity, ...args], { cwd: folder, stdio: "pipe" }).toString();
}

function commitAll(folder: string): void {
  git(folder, "add", "-A");
  git(folder, "commit", "--allow-empty", "-m", "more");
}

async function changesIn(folder: string, whole: string[] = []): Promise<Changes> {
  const reading = await readChanges(folder, whole);
  if (!reading.ok) throw new Error(reading.reason);
  return reading.changes;
}

beforeEach(() => {
  project = join(realpathSync(mkdtempSync(join(tmpdir(), "promptopolis-changes-"))), "shop");
  mkdirSync(join(project, "src"), { recursive: true });
  git(project, "init", "-b", "main");
  writeFileSync(join(project, ".gitignore"), ".env\n.claude/\n");
  writeFileSync(join(project, "src/cart.ts"), "one\ntwo\nthree\nfour\nfive\n");
  writeFileSync(join(project, "old.txt"), "gone\n");
  commitAll(project);
  copy = join(project, ".claude/worktrees/fix-1a2b");
  git(project, "worktree", "add", "-b", "worktree-fix-1a2b", copy);
});

describe("readChanges", () => {
  it("shows all a task did in its copy: committed, not committed and new files", async () => {
    writeFileSync(join(copy, "src/cart.ts"), "one\n2\nthree\nfour\nfive\n");
    commitAll(copy);
    rmSync(join(copy, "old.txt"));
    writeFileSync(join(copy, "src/new.ts"), "hello\n");
    writeFileSync(join(copy, ".env"), "SECRET=1\n");
    const { root, isWholeTask, files } = await changesIn(copy);
    expect({ root, isWholeTask }).toEqual({ root: copy, isWholeTask: true });
    expect(files.map((f) => [f.path, f.added, f.removed, f.isDeleted])).toEqual([
      ["old.txt", 0, 1, true],
      ["src/cart.ts", 1, 1, false],
      ["src/new.ts", 1, 0, false],
    ]);
    expect(files[1]?.patch).toContain("\n-two\n+2\n");
  });

  it("leaves the agent's own index alone", async () => {
    writeFileSync(join(copy, "new.ts"), "hello\n");
    const index = git(copy, "rev-parse", "--git-path", "index").trim();
    const before = readFileSync(index);
    await changesIn(copy);
    expect(readFileSync(index).equals(before)).toBe(true);
    expect(git(copy, "status", "--porcelain")).toBe("?? new.ts\n");
  });

  it("leaves out what others did since, and what was merged", async () => {
    writeFileSync(join(copy, "mine.ts"), "mine\n");
    commitAll(copy);
    writeFileSync(join(project, "theirs.ts"), "theirs\n");
    commitAll(project);
    expect((await changesIn(copy)).files.map((f) => f.path)).toEqual(["mine.ts"]);
    git(copy, "merge", "main");
    expect((await changesIn(copy)).files.map((f) => f.path)).toEqual(["mine.ts"]);
    git(project, "merge", "worktree-fix-1a2b");
    expect((await changesIn(copy)).files).toEqual([]);
  });

  it("shows what isn't committed in a shared folder, also from a folder inside it", async () => {
    writeFileSync(join(project, "old.txt"), "changed\n");
    const { root, isWholeTask, files } = await changesIn(join(project, "src"));
    expect({ root, isWholeTask }).toEqual({ root: project, isWholeTask: false });
    expect(files.map((f) => f.path)).toEqual(["old.txt"]);
  });

  it("reads odd names, moves, links and files that aren't text", async () => {
    renameSync(join(copy, "src/cart.ts"), join(copy, 'src/my "cart" é.ts'));
    writeFileSync(join(copy, "tab\there.txt"), "x");
    writeFileSync(join(copy, "picture.png"), Buffer.from([0, 1, 2, 0]));
    writeFileSync(join(copy, "trap.md"), "diff --git a/x b/x\n@@ -1 +1 @@\n");
    rmSync(join(copy, "old.txt"));
    symlinkSync("trap.md", join(copy, "old.txt"));
    const { files } = await changesIn(copy);
    const byPath = new Map(files.map((f) => [f.path, f]));
    expect([...byPath.keys()].sort()).toEqual(
      ["old.txt", "picture.png", 'src/my "cart" é.ts', "tab\there.txt", "trap.md"].sort(),
    );
    expect(byPath.get('src/my "cart" é.ts')).toMatchObject({ oldPath: "src/cart.ts", added: 0 });
    expect(byPath.get("picture.png")).toMatchObject({ added: null, removed: null });
    expect(byPath.get("trap.md")?.patch).toContain("+diff --git a/x b/x\n+@@ -1 +1 @@");
    expect(byPath.get("old.txt")?.patch?.match(/^diff --git/gm)).toHaveLength(2);
  });

  it("isn't confused by the user's git settings", async () => {
    git(project, "config", "diff.noprefix", "true");
    git(project, "config", "diff.external", "false");
    git(project, "config", "color.ui", "always");
    writeFileSync(join(copy, "old.txt"), "changed\n");
    expect((await changesIn(copy)).files[0]?.patch).toMatch(/^diff --git a\/old.txt b\/old.txt\n/);
  });

  it("holds a long change back until it is asked for", async () => {
    writeFileSync(join(copy, "lock.json"), "line\n".repeat(2_000));
    expect((await changesIn(copy)).files[0]).toMatchObject({ added: 2_000, patch: null });
    expect((await changesIn(copy, ["lock.json"])).files[0]?.patch).toContain("+line");
  });

  it("works before the first commit", async () => {
    const fresh = realpathSync(mkdtempSync(join(tmpdir(), "promptopolis-fresh-")));
    git(fresh, "init");
    writeFileSync(join(fresh, "a.ts"), "a\n");
    expect((await changesIn(fresh)).files.map((f) => f.path)).toEqual(["a.ts"]);
  });

  it("says why there is nothing to read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const plain = realpathSync(mkdtempSync(join(tmpdir(), "promptopolis-plain-")));
    const broken = join(project, ".claude/worktrees/broken");
    mkdirSync(broken);
    for (const folder of [plain, broken, `${copy}-gone`]) {
      expect(await readChanges(folder, []), folder).toMatchObject({ ok: false });
    }
  });
});
