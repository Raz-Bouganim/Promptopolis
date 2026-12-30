import { describe, expect, it } from "vitest";
import { commandLine, commandsFor, isSameCommand, lockedManager } from "../run-commands.ts";

function linesFor(scripts: Record<string, unknown>): string[] {
  return commandsFor(["package.json"], { scripts }, null).map(commandLine);
}

describe("commandsFor", () => {
  it("puts the common jobs first and keeps the project's order for the rest", () => {
    const scripts = { lint: "eslint", format: "prettier", test: "vitest", start: "a", dev: "b" };
    expect(linesFor(scripts)).toEqual([
      "npm run dev",
      "npm run start",
      "npm run test",
      "npm run lint",
      "npm run format",
      "npm install",
    ]);
  });

  it("shows the hooks that run around a script, and doesn't offer them alone", () => {
    const scripts = { pretest: "tsc", test: "vitest", posttest: "rm -r tmp", prepare: "husky" };
    const commands = commandsFor(["package.json"], { scripts }, null);
    expect(commands.map((c) => c.script)).toEqual(["tsc && vitest && rm -r tmp", "husky", null]);
  });

  it("leaves out the test script that npm fills in, options and damaged scripts", () => {
    const scripts = {
      test: 'echo "Error: no test specified" && exit 1',
      "--prefix=/tmp": "x",
      broken: 3,
    };
    expect(linesFor(scripts)).toEqual(["npm install"]);
  });

  it("takes the package manager from the lock file, then from package.json", () => {
    const packageJson = { packageManager: "yarn@4.1.0", scripts: { dev: "vite" } };
    expect(commandsFor([], packageJson, "pnpm")[0]?.program).toBe("pnpm");
    expect(commandsFor([], packageJson, null)[0]?.program).toBe("yarn");
  });

  it("survives a package.json that isn't one", () => {
    for (const odd of [null, [], "x", { scripts: [] }, { scripts: null }]) {
      expect(() => commandsFor([], odd, null)).not.toThrow();
    }
  });

  it("keeps scripts named like an object's own parts", () => {
    expect(linesFor({ constructor: "a", toString: "b" })).toHaveLength(3);
  });

  it("knows other toolchains by their files", () => {
    const commands = commandsFor(["Cargo.toml", "src", "constructor"], null, null);
    expect(commands.map(commandLine)).toEqual(["cargo run", "cargo test", "cargo build"]);
  });
});

describe("lockedManager", () => {
  it("finds none without a lock file", () => {
    expect(lockedManager(["package.json"])).toBeNull();
    expect(lockedManager(["bun.lock"])).toBe("bun");
  });
});

describe("isSameCommand", () => {
  it("tells apart a script that changed under the same name", () => {
    const [before] = commandsFor([], { scripts: { test: "vitest" } }, null);
    const [after] = commandsFor([], { scripts: { test: "git push" } }, null);
    expect(isSameCommand(before!, before!)).toBe(true);
    expect(isSameCommand(before!, after!)).toBe(false);
  });
});
