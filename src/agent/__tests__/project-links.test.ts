import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { findProjectLinks } from "../project-links.ts";

/** Writes files under a new folder, and returns a function that resolves paths in it. */
function disk(files: Record<string, object | string>): (path: string) => string {
  const root = mkdtempSync(join(tmpdir(), "promptopolis-links-"));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(
      join(root, path),
      typeof content === "string" ? content : JSON.stringify(content),
    );
  }
  return (path) => join(root, path);
}

describe("findProjectLinks", () => {
  it("links a project to the one whose package it uses, monorepo packages included", async () => {
    const at = disk({
      "web/apps/shop/package.json": { name: "shop", dependencies: { "@acme/ui": "^1.0.0" } },
      "kit/package.json": { name: "kit" },
      "kit/packages/ui/package.json": { name: "@acme/ui", devDependencies: { kit: "*" } },
      "docs/package.json": { name: "docs", dependencies: { left: "1" } },
    });
    expect(await findProjectLinks([at("web"), at("kit"), at("docs")])).toEqual([
      { from: at("web"), to: at("kit"), reason: "uses" },
    ]);
  });

  it("follows a dependency on a folder", async () => {
    const at = disk({
      "web/package.json": { dependencies: { shared: "file:../libs/shared" } },
      "libs/shared/index.js": "",
    });
    expect(await findProjectLinks([at("web"), at("libs")])).toEqual([
      { from: at("web"), to: at("libs"), reason: "uses" },
    ]);
  });

  it("doesn't guess between two projects that declare the same name", async () => {
    const at = disk({
      "web/package.json": { dependencies: { api: "1" } },
      "api/package.json": { name: "api" },
      "api-copy/package.json": { name: "api" },
    });
    expect(await findProjectLinks([at("web"), at("api"), at("api-copy")])).toEqual([]);
  });

  it("links a project to the innermost workspace that holds it", async () => {
    const at = disk({
      "docs/readme.md": "",
      "docs/shop/CLAUDE.md": "",
      "docs/shop/web/.git/HEAD": "",
      "docs/shop-old/.git/HEAD": "",
    });
    const projects = ["docs", "docs/shop", "docs/shop/web", "docs/shop-old"].map(at);
    expect(await findProjectLinks(projects)).toEqual([
      { from: at("docs/shop/web"), to: at("docs/shop"), reason: "inside" },
    ]);
  });

  it("links the parts of one product by their folders' names", async () => {
    const at = disk({ "shop-web/readme.md": "", "shop-api/readme.md": "" });
    expect(await findProjectLinks([at("shop-web"), at("shop-api")])).toEqual([
      { from: at("shop-api"), to: at("shop-web"), reason: "named" },
    ]);
  });

  it("carries on past a broken manifest or a missing folder", async () => {
    const at = disk({ "web/package.json": "{ nope", "api/package.json": "null" });
    expect(await findProjectLinks([at("web"), at("api"), at("gone")])).toEqual([]);
  });
});
