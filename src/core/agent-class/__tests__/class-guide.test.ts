import { describe, expect, it } from "vitest";
import { classGuide } from "../class-guide.ts";

function levels(agentClass: string): Record<string, string> {
  return Object.fromEntries(classGuide(agentClass)!.abilities.map((a) => [a.label, a.level]));
}

describe("classGuide", () => {
  it("shows what stops a Scout from doing a Builder's job", () => {
    expect(levels("Scout")).toMatchObject({
      "Read and search the project": "yes",
      "Change files": "no",
      "Run commands": "no",
      "Start subagents": "no",
    });
    expect(levels("Builder")).toMatchObject({ "Change files": "yes", "Start subagents": "yes" });
  });

  it("says what a Runner's commands are limited to", () => {
    const run = classGuide("Runner")!.abilities.find((a) => a.label === "Run commands");
    expect(run).toMatchObject({
      level: "limited",
      limit: expect.stringContaining("tests") as string,
    });
  });

  it("says when a skill can't run its own commands", () => {
    expect(levels("Builder")).toMatchObject({ "Use your skills": "yes" });
    expect(levels("Runner")).toMatchObject({ "Use your skills": "limited" });
  });

  it("returns null for an unknown class", () => {
    expect(classGuide("Explore")).toBeNull();
  });
});
