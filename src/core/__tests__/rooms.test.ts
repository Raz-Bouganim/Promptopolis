import { describe, expect, it } from "vitest";
import type { Location } from "../events.ts";
import { locationForTool } from "../rooms.ts";

const bash = (command: string): Location => locationForTool("Bash", { command });

describe("locationForTool", () => {
  it.each([
    ["Read", "library"],
    ["Grep", "library"],
    ["Glob", "library"],
    ["Write", "forge"],
    ["Edit", "forge"],
    ["MultiEdit", "forge"],
    ["WebFetch", "hall"],
    ["Agent", "hall"],
    ["mcp__github__create_issue", "hall"],
  ])("%s happens in the %s", (tool, location) => {
    expect(locationForTool(tool, {})).toBe(location);
  });

  it("does not throw on a Bash call with no command", () => {
    expect(locationForTool("Bash", {})).toBe("hall");
  });
});

describe("shell commands", () => {
  it.each<[Location, string]>([
    ["center", "git status"],
    ["center", "cd foo && git commit -m x"],
    ["center", "GIT_PAGER=cat git log"],
    ["center", "git log --oneline | head -5"],
    ["center", "/usr/bin/git diff"],
    ["gym", "npm test"],
    ["gym", "pnpm run build"],
    ["gym", "npm --prefix app run test:unit"],
    ["gym", "npx vitest run"],
    ["gym", "npx tsc --noEmit"],
    ["gym", "cd app && eslint src"],
    ["gym", "./node_modules/.bin/vitest"],
    ["gym", "(cd app && npm run check)"],
    ["gym", "python3 -m pytest -q"],
    ["gym", "CI=1 timeout 60 go test ./..."],
    ["gym", "./scripts/build.sh"],
    ["forge", "mkdir -p src/a"],
    ["forge", "sed -i 's/a/b/' x.ts"],
    ["forge", "echo hi > a.ts"],
    ["forge", 'echo hi >> "$OUT"'],
    ["forge", "find . -name '*.tmp' -delete"],
    ["forge", "find . -name x | xargs rm"],
    ["library", "ls -la"],
    ["library", "sed -n 1,20p a.ts"],
    ["library", "cat a.ts 2>/dev/null"],
    ["library", "for f in *.ts; do cat $f; done"],
    ["hall", "npm install"],
    ["hall", "node scripts/x.js"],
    ["hall", ""],
  ])("%s: %s", (location, command) => {
    expect(bash(command)).toBe(location);
  });

  it("sends the live run's file-listing commands to the Library", () => {
    expect(
      bash(
        "ls -la && find . -path ./node_modules -prune -o -path './.git' -prune -o -path '*/dist' -prune -o -type f -print | head -300",
      ),
    ).toBe("library");
    expect(bash("cat README.md package.json && head -40 CLAUDE.md && ls out")).toBe("library");
  });

  it("ignores room words that are only paths or arguments", () => {
    expect(bash("ls build")).toBe("library");
    expect(bash("cat src/test/a.ts")).toBe("library");
    expect(bash("test -f a.ts")).toBe("hall");
  });

  it("ignores commands inside quotes and heredocs", () => {
    expect(bash('grep -E "a|git b" src')).toBe("library");
    expect(bash("rg 'x > y; rm z' src")).toBe("library");
    expect(bash("cat > a.md <<'EOF'\ngit status\nit's\nEOF")).toBe("forge");
    expect(bash("python3 - <<EOF\nrm x\nEOF")).toBe("hall");
  });

  it("does not let an output filter hide what produced the output", () => {
    expect(bash("npm install 2>&1 | tail -5")).toBe("hall");
    expect(bash("npm test 2>&1 | grep FAIL")).toBe("gym");
  });

  it("logging a test run is still a test run", () => {
    expect(bash("npm test > out.log 2>&1")).toBe("gym");
    expect(bash("npm test &> out.log")).toBe("gym");
  });

  it("picks the most consequential room: Center, Forge, Gym, Library", () => {
    expect(bash("npm test && git commit -m x")).toBe("center");
    expect(bash("npm test && rm -rf out")).toBe("forge");
    expect(bash("cat a.ts && npm test")).toBe("gym");
  });

  it("stays fast on long adversarial input", () => {
    const start = performance.now();
    bash(`npm ${"-a b ".repeat(5000)}x`);
    bash(`sed ${"-a ".repeat(5000)}x`);
    bash(`cat ${"<<A\n".repeat(2000)}`);
    bash(`find ${" -exec".repeat(5000)}`);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
