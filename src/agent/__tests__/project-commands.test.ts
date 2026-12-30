import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { commandLine } from "../../core/run-commands.ts";
import { readProjectCommands } from "../project-commands.ts";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "project-commands-"));
  mkdirSync(join(root, "shop", ".git"), { recursive: true });
  mkdirSync(join(root, "shop", "web"));
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("readProjectCommands", () => {
  it("finds the package manager at the top of the repository, not above it", () => {
    const web = join(root, "shop", "web");
    writeFileSync(join(web, "package.json"), '{"scripts":{"dev":"vite"}}');
    writeFileSync(join(root, "yarn.lock"), "");
    expect(readProjectCommands(web).map(commandLine)).toContain("npm run dev");
    writeFileSync(join(root, "shop", "pnpm-lock.yaml"), "");
    expect(readProjectCommands(web).map(commandLine)).toContain("pnpm run dev");
  });

  it("offers nothing for a broken package.json", () => {
    writeFileSync(join(root, "shop", "package.json"), "{");
    expect(readProjectCommands(join(root, "shop"))).toEqual([]);
  });
});
