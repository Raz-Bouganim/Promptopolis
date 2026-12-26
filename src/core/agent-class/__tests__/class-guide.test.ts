import { describe, expect, it } from "vitest";
import { classGuide } from "../class-guide.ts";

function levels(agentClass: string): Record<string, string> {
  return Object.fromEntries(classGuide(agentClass)!.abilities.map((a) => [a.label, a.level]));
}

describe("classGuide", () => {
  it("shows what stops a Lookout from doing a Worker's job", () => {
    expect(levels("Lookout")).toMatchObject({
      "Read and search the project": "yes",
      "Change files": "no",
      "Run commands": "no",
      "Push and pull requests": "no",
      "Start subagents": "no",
      "Use your skills": "limited",
    });
    expect(levels("Worker")).toMatchObject({
      "Change files": "yes",
      "Run commands": "yes",
      "Push and pull requests": "limited",
      "Use your skills": "yes",
    });
  });

  it("returns null for an unknown role", () => {
    expect(classGuide("Explore")).toBeNull();
  });
});
