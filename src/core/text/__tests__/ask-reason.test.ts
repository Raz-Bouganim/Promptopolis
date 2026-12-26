import { expect, it } from "vitest";
import { askReason } from "../ask-reason.ts";

it("rewords a reason it knows and keeps one it doesn't", () => {
  expect(askReason("Path is outside allowed working directories")).toBe(
    "this is outside the project's folder",
  );
  expect(askReason("Runs a script")).toBe("Runs a script");
});
