import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readShellEnvironment } from "../shell-environment.ts";

function homeWith(startupFile: string): string {
  const home = mkdtempSync(join(tmpdir(), "promptopolis-home-"));
  writeFileSync(join(home, ".bash_profile"), startupFile);
  return home;
}

describe("readShellEnvironment", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reads what the user's start-up file sets, past anything it prints", async () => {
    vi.stubEnv(
      "HOME",
      homeWith(`echo "Welcome back"\nexport PATH="/my/tools:$PATH"\nexport NOTE=$'one\\ntwo'\n`),
    );

    const environment = await readShellEnvironment("/bin/bash");

    expect(environment["PATH"]).toMatch(/^\/my\/tools:/);
    expect(environment["NOTE"]).toBe("one\ntwo");
  });

  it("leaves out what belongs to the shell it asked", async () => {
    vi.stubEnv("HOME", homeWith(""));

    const environment = await readShellEnvironment("/bin/bash");

    expect(environment).not.toHaveProperty("PWD");
    expect(environment).not.toHaveProperty("SHLVL");
    expect(environment).not.toHaveProperty("ELECTRON_RUN_AS_NODE");
  });

  it("doesn't wait for a start-up file that asks a question", async () => {
    vi.stubEnv("HOME", homeWith("read -r answer\nexport ANSWER=[$answer]\n"));

    expect((await readShellEnvironment("/bin/bash"))["ANSWER"]).toBe("[]");
  });

  it("doesn't wait for a program the start-up file leaves running", async () => {
    vi.stubEnv("HOME", homeWith("sleep 8 &\nexport READY=yes\n"));

    expect((await readShellEnvironment("/bin/bash"))["READY"]).toBe("yes");
  }, 4_000);

  it("fails when there is no such shell", async () => {
    await expect(readShellEnvironment("/no/such/shell")).rejects.toThrow("ENOENT");
  });

  it("fails when the shell stops before it answers", async () => {
    vi.stubEnv("HOME", homeWith("exit 3\n"));

    await expect(readShellEnvironment("/bin/bash")).rejects.toThrow();
  });
});
