import { mkdirSync, mkdtempSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { editorCommand, isTerminal, openInEditor } from "../editor.ts";

let folder: string;
const FILE = "/code/shop/src/cart.ts";

function put(path: string, text = ""): string {
  const file = join(folder, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text, { mode: 0o755 });
  return file;
}

beforeEach(() => {
  folder = realpathSync(mkdtempSync(join(tmpdir(), "promptopolis-editor-")));
});

describe("editorCommand", () => {
  const onMac = (app: string | null): unknown => editorCommand(app, FILE, 12, "darwin");

  it("uses the Mac's own text editor until one is chosen", () => {
    expect(onMac(null)).toEqual({ program: "/usr/bin/open", args: ["-t", FILE] });
  });

  it("goes to the line in any editor made from VS Code", () => {
    const resources = "Fork.app/Contents/Resources/app";
    put(`${resources}/product.json`, JSON.stringify({ applicationName: "fork" }));
    const tool = put(`${resources}/bin/fork`);
    expect(onMac(join(folder, "Fork.app"))).toEqual({
      program: tool,
      args: ["--goto", `${FILE}:12`],
    });
  });

  it("opens just the file in an app it knows nothing about", () => {
    const app = join(folder, "Notes.app");
    mkdirSync(app);
    expect(onMac(app)).toEqual({ program: "/usr/bin/open", args: ["-a", app, FILE] });
  });
});

it("knows a terminal, which would run the file", () => {
  expect(["Terminal", "iTerm", "Ghostty"].every(isTerminal)).toBe(true);
  expect(["Cursor", "Zed", "TextEdit"].some(isTerminal)).toBe(false);
});

describe("openInEditor", () => {
  it("opens only files inside the project", async () => {
    const outside = put("secret.txt");
    put("shop/cart.ts");
    const root = join(folder, "shop");
    symlinkSync(outside, join(root, "link.txt"));
    const app = put("editor", "#!/bin/sh\nexit 0\n");
    const open = (path: string): Promise<unknown> => openInEditor(app, { root, path, line: 1 });
    for (const path of ["../secret.txt", "link.txt", "gone.ts", "."]) {
      expect(await open(path), path).toMatchObject({ ok: false });
    }
  });
});
