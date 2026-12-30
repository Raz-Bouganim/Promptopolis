import { expect, it } from "vitest";
import { commandMatches, modelFor, type Command, type Model } from "../session-choices.ts";

const command = (name: string, isBuiltIn = true): Command => ({
  name,
  isBuiltIn,
  description: "",
  argumentHint: "",
});
const COMMANDS = [
  command("compact"),
  command("review"),
  command("deploy", false),
  command("my-review", false),
];
const names = (query: string): string[] => commandMatches(COMMANDS, query, 9).map((c) => c.name);

it("lists your own commands before Claude Code's", () => {
  expect(names("")).toEqual(["deploy", "my-review", "compact", "review"]);
});

it("puts names that start with it first", () => {
  expect(names("rev")).toEqual(["review", "my-review"]);
});

it("offers nothing once a name is complete", () => {
  expect(names("Review")).toEqual([]);
});

it("knows a model by what it was told or by its full id", () => {
  const model = (value: string, id: string): Model => ({ value, id, name: value, description: "" });
  const models = [model("opus", "claude-opus-5-5"), model("haiku", "claude-haiku-5-5")];
  expect(modelFor(models, "haiku")?.value).toBe("haiku");
  expect(modelFor(models, "claude-haiku-5-5")?.value).toBe("haiku");
  expect(modelFor(models, "claude-other")).toBeUndefined();
});
