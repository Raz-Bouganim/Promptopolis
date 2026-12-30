import { expect, it } from "vitest";
import {
  canOpenPull,
  checksSummary,
  type CheckOutcome,
  type PullRequest,
} from "../pull-request.ts";

const pull = (state: PullRequest["state"]): PullRequest => ({
  number: 1,
  title: "Fix",
  url: "https://github.com/acme/shop/pull/1",
  state,
  base: "main",
  headSha: "a",
  checks: [],
  mergeState: "ready",
});

it("sums up the checks, the worst first", () => {
  const checks = (...outcomes: CheckOutcome[]): string =>
    checksSummary(outcomes.map((outcome) => ({ name: "test", outcome, url: null })));
  expect(checks("passed", "failed", "passed")).toBe("1 failed, 2 passed");
  expect(checks("running", "skipped")).toBe("1 still running, 1 skipped");
  expect(checks()).toBe("No checks yet");
});

it("allows another pull request only for work the last one doesn't hold", () => {
  expect(canOpenPull(null, "a")).toBe(true);
  expect(canOpenPull(pull("open"), "b")).toBe(false);
  expect(canOpenPull(pull("merged"), "a")).toBe(false);
  expect(canOpenPull(pull("merged"), "b")).toBe(true);
});
