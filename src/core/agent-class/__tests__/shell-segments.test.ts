import { describe, expect, it } from "vitest";
import { shellSegments } from "../shell-segments.ts";

const texts = (command: string): string[] | null =>
  shellSegments(command)?.map((s) => s.text) ?? null;

describe("shellSegments", () => {
  it("splits on every separator, and on none inside quotes", () => {
    expect(texts("a && b || c; d | e & f\ng 2>&1")).toEqual(["a", "b", "c", "d", "e", "f", "g"]);
    expect(texts(`git commit -m "a; b | c" -m 'd && e'`)).toEqual([
      "git commit -m a; b | c -m d && e",
    ]);
  });

  it("surfaces the commands inside every kind of substitution", () => {
    for (const command of [
      "echo $(rm x)",
      'echo "$(rm x)"',
      "echo `rm x`",
      "echo $(echo $(rm x))",
      "cat <(rm x)",
      "echo a > >(rm x)",
    ]) {
      expect(texts(command), command).toContain("rm x");
    }
    expect(texts("echo '$(rm x)'")).toHaveLength(1);
  });

  it("blanks quoted text in `bare` and keeps it in `text`", () => {
    expect(shellSegments('git "config" x')).toMatchObject([
      { bare: 'git "" x', text: "git config x" },
    ]);
  });

  it("tells a write from a harmless redirect", () => {
    const writes = (command: string): boolean | undefined =>
      shellSegments(command)?.some((s) => s.writesFile);
    for (const command of [
      "a > b",
      "a >> b",
      "a >| b",
      "a &> b",
      "a >& b",
      "a 2>b",
      "a <> b",
      "a > b > c",
    ]) {
      expect(writes(command), command).toBe(true);
    }
    for (const command of ["a 2>&1", "a > /dev/null", "a &>/dev/null", "a < b", "a 'x > y'"]) {
      expect(writes(command), command).toBe(false);
    }
    expect(writes("a > /dev/null/../../b")).toBe(true);
  });

  it("treats a heredoc body as text and carries on after it", () => {
    const command = "git commit -m \"$(cat <<'EOF'\nIt's `done`; rm x\nEOF\n)\" && git push";
    expect(texts(command)).toEqual(["cat", "git commit -m $()", "git push"]);
    expect(texts("cat <<EOF\nhi\nEOF\nrm x")).toEqual(["cat", "rm x"]);
  });

  it("doesn't take a redirect's operand for the command", () => {
    expect(shellSegments("<<<git make x")?.[0]?.bare).toBe("<<<git make x");
    expect(shellSegments("ls 2>&1<(pwd)x")?.at(-1)?.writesFile).toBe(true);
    expect(shellSegments("ls a$${x:- >b}")).toBeNull();
  });

  it("gives up on what it can't read with certainty", () => {
    for (const command of [
      "echo 'open",
      'echo "open',
      "echo $(open",
      "echo )",
      "(rm x)",
      "ls () { rm x; }",
      "echo $((1 + 1))",
      'echo "${x:-$(rm x)}"',
      "echo $'\\x2d'",
      "find . -{delete,print}",
      "ls # it's\nrm x # '",
      "cat <<EOF\n$(rm x)\nEOF",
      "cat <<EOF\nno end",
    ]) {
      expect(shellSegments(command), command).toBeNull();
    }
  });
});
