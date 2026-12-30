import { describe, expect, it } from "vitest";
import { commitsFromLog, filesFromStatus, pullDraft, type WorkBranch } from "../branch.ts";

describe("filesFromStatus", () => {
  it("says what happened to each file, staged or not", () => {
    const status = [" M a b.ts", "M  c.ts", "?? new.ts", "A  added.ts", " D gone.ts", "UU both.ts"];
    expect(filesFromStatus(`${status.join("\0")}\0`)).toEqual([
      { path: "a b.ts", change: "edited" },
      { path: "c.ts", change: "edited" },
      { path: "new.ts", change: "new" },
      { path: "added.ts", change: "new" },
      { path: "gone.ts", change: "deleted" },
      { path: "both.ts", change: "conflict" },
    ]);
  });

  it("lists a file taken out of git but kept on disk once", () => {
    expect(filesFromStatus("D  x.ts\0?? x.ts\0")).toEqual([{ path: "x.ts", change: "edited" }]);
  });

  it("finds nothing in a clean checkout", () => {
    expect(filesFromStatus("")).toEqual([]);
  });
});

describe("pullDraft", () => {
  const branch = (log: string, template: string | null = null): WorkBranch => ({
    name: "fix",
    headSha: "b",
    files: [],
    commits: commitsFromLog(log),
    unpushed: 0,
    hasRemote: true,
    template,
  });
  const ONE = "b\x1fFix the cart\x1fIt lost items.\n\0";
  const TWO = `${ONE}a\x1fAdd a test\x1f\0`;

  it("takes its words from a single commit", () => {
    expect(pullDraft(branch(ONE), "Repair it")).toEqual({
      title: "Fix the cart",
      body: "It lost items.",
    });
  });

  it("names the task and lists several commits, oldest first", () => {
    expect(pullDraft(branch(TWO), "Repair it")).toEqual({
      title: "Repair it",
      body: "- Add a test\n- Fix the cart",
    });
  });

  it("starts from the project's own template", () => {
    expect(pullDraft(branch(ONE, "## Why"), "Repair it").body).toBe("## Why");
  });
});
