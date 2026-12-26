import { describe, expect, it } from "vitest";
import {
  canChangeFiles,
  canRunCommands,
  knownClasses,
  policyForClass,
  toolsForClass,
  toolVerdict,
} from "../registry.ts";

describe("toolsForClass", () => {
  it("offers a Worker first, then a Lookout", () => {
    expect(knownClasses()).toEqual(["Worker", "Lookout"]);
  });

  it("gives a Lookout nothing that changes files, runs commands or starts an agent that could", () => {
    const tools = toolsForClass("Lookout")!;
    for (const tool of ["Write", "Edit", "MultiEdit", "NotebookEdit", "Bash", "Task", "Agent"]) {
      expect(tools).not.toContain(tool);
      expect(toolsForClass("Worker")).toContain(tool);
    }
    expect(tools).toContain("Read");
  });

  it("lets every role look MCP tools up instead of loading them all at the start", () => {
    for (const name of knownClasses()) {
      expect(toolsForClass(name), name).toContain("ToolSearch");
    }
  });

  it("returns a fresh array so callers cannot corrupt the table", () => {
    toolsForClass("Lookout")!.push("EVIL");
    expect(toolsForClass("Lookout")).not.toContain("EVIL");
  });

  it("returns undefined for an unknown role", () => {
    expect(toolsForClass("Wizard")).toBeUndefined();
  });
});

describe("former classes", () => {
  it("still limit an agent, as the role that took their place", () => {
    const roles = ["Scout", "Reviewer", "Builder", "Runner", "Keeper"].map(
      (name) => policyForClass(name)?.name,
    );
    expect(roles).toEqual(["Lookout", "Lookout", "Worker", "Worker", "Worker"]);
  });
});

describe("what a role can do", () => {
  it("tells a Lookout from the rest", () => {
    expect([canChangeFiles("Worker"), canRunCommands("Worker")]).toEqual([true, true]);
    expect([canChangeFiles("Lookout"), canRunCommands("Lookout")]).toEqual([false, false]);
    expect([canChangeFiles("Wizard"), canRunCommands("Wizard")]).toEqual([true, true]);
  });
});

describe("toolVerdict", () => {
  it("makes a push ask, whoever sends it", () => {
    for (const role of ["Worker", "Builder", "Wizard"]) {
      expect(toolVerdict(role, "Bash", { command: "git push" }).kind, role).toBe("ask");
    }
    expect(toolVerdict("Worker", "Bash", { command: "npm test" }).kind).toBe("pass");
  });

  it("makes only a Lookout ask before an MCP tool", () => {
    expect(toolVerdict("Lookout", "mcp__linear__get_issue", {}).kind).toBe("ask");
    expect(toolVerdict("Worker", "mcp__linear__get_issue", {}).kind).toBe("pass");
  });
});
