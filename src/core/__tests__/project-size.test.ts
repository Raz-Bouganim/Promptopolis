import { expect, it } from "vitest";
import { projectSize } from "../project-size.ts";

it("grows a project's island in three steps", () => {
  const sizes = [0, 4, 5, 24, 25, 900].map(projectSize);
  expect(sizes).toEqual(["small", "small", "medium", "medium", "large", "large"]);
});
