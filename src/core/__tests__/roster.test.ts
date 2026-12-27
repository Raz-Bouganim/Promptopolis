import { describe, expect, it } from "vitest";
import { classGuide } from "../agent-class/class-guide.ts";
import { knownClasses, toolsForClass } from "../agent-class/registry.ts";
import type { PromptopolisEvent } from "../events.ts";
import { reduce } from "../reducer.ts";
import { atWork, classOf, draftProblem, limitsToSave, type RosterMember } from "../roster.ts";
import { colorKey } from "../text/agent-color.ts";
import { initialWorld, type AgentState } from "../world.ts";

const limits = (...allowed: string[]): { allowed: string[]; blocked: string[] } => ({
  allowed,
  blocked: [],
});

const rowan: RosterMember = {
  name: "Rowan",
  description: "Reviews",
  scope: "project",
  file: "/repo/.claude/agents/rowan.md",
  agentClass: "Lookout",
  limits: limits("Read"),
  model: null,
};

function started(rosterName?: string): AgentState {
  const event: PromptopolisEvent = {
    v: 1,
    seq: 1,
    ts: "2026-12-26T10:00:00.000Z",
    kind: "agent.spawned",
    source: "agent",
    agentId: "rowan-1",
    sessionId: null,
    name: "Rowan",
    agentClass: "Lookout",
    cwd: "/repo",
    ...(rosterName !== undefined && { rosterName }),
  };
  return reduce(initialWorld(), event).agents["rowan-1"]!;
}

describe("classOf", () => {
  it("takes the role the file names, or the one after a former class", () => {
    expect(classOf("Worker", limits("Read"))).toBe("Worker");
    expect(classOf("Keeper", limits("Read", "Bash"))).toBe("Worker");
    expect(classOf("Reviewer", limits("Read"))).toBe("Lookout");
  });

  it("is a Lookout only when the file leaves it nothing else", () => {
    expect(classOf(undefined, limits("Read", "WebFetch"))).toBe("Lookout");
    expect(classOf("Wizard", limits("Read", "Edit"))).toBe("Worker");
    expect(classOf(undefined, limits("Read", "Bash"))).toBe("Worker");
  });

  it("counts blocked tools", () => {
    const blocked = ["Write", "Edit", "MultiEdit", "NotebookEdit", "Bash", "Task", "Agent"];
    expect(classOf(undefined, { allowed: null, blocked })).toBe("Lookout");
    expect(classOf(undefined, { allowed: null, blocked: [] })).toBe("Worker");
  });
});

describe("limitsToSave", () => {
  it("never leaves a role fewer built-in tools than it has", () => {
    for (const name of knownClasses()) {
      const { allowed } = limitsToSave(name);
      if (allowed) expect(allowed).toEqual(toolsForClass(name));
    }
  });
});

describe("a file's limits in the class guide", () => {
  const levelOf = (label: string, allowed: string[]): string | undefined =>
    classGuide("Worker", limits(...allowed))?.abilities.find((a) => a.label === label)?.level;

  it("takes away what the file leaves out", () => {
    expect(levelOf("Change files", ["Read", "Bash"])).toBe("no");
    expect(levelOf("Run commands", ["Read", "Bash"])).toBe("yes");
    expect(levelOf("Use your skills", ["Read"])).toBe("no");
    expect(levelOf("Use MCP tools", ["Read"])).toBe("no");
    expect(levelOf("Use MCP tools", ["Read", "mcp__linear"])).toBe("yes");
  });
});

describe("draftProblem", () => {
  const draft = {
    name: "Hazel",
    description: "Reviews",
    instructions: "",
    agentClass: "Lookout",
    scope: "project",
  } as const;

  it("accepts a new name", () => {
    expect(draftProblem(draft, [rowan])).toBeNull();
  });

  it("refuses names Claude Code would skip, and one already there", () => {
    for (const name of ["", " ", "-x", "a:b", "x".repeat(257), "rowan"]) {
      expect(draftProblem({ ...draft, name }, [rowan])).not.toBeNull();
    }
    expect(draftProblem({ ...draft, description: " " }, [])).not.toBeNull();
  });
});

describe("a started roster member", () => {
  it("is at work until it exits, in its own project", () => {
    const agent = started("Rowan");
    expect(atWork(rowan, [agent], "/repo")).toBe(agent);
    expect(atWork(rowan, [agent], "/other")).toBeUndefined();
    expect(atWork({ ...rowan, scope: "yours" }, [agent], null)).toBe(agent);
    expect(atWork(rowan, [{ ...agent, status: "exited" }], "/repo")).toBeUndefined();
  });

  it("is not mistaken for a one-off of the same name", () => {
    expect(atWork(rowan, [started()], "/repo")).toBeUndefined();
  });

  it("keeps its colors from one session to the next", () => {
    expect(colorKey(started("Rowan"))).toBe("Rowan");
    expect(colorKey(started())).toBe("rowan-1");
  });
});
