import { expect, it } from "vitest";
import { fileMatches } from "../file-matches.ts";

const PATHS = ["src/shop/cart.ts", "docs/cart-notes.md", "src/cart/total.ts", "README.md"];

it("puts names that start with it first, then shorter paths", () => {
  expect(fileMatches(PATHS, "cart", 9)).toEqual([
    "src/shop/cart.ts",
    "docs/cart-notes.md",
    "src/cart/total.ts",
  ]);
});

it("finds letters in order, whatever their case", () => {
  expect(fileMatches(PATHS, "SrcTot", 9)).toEqual(["src/cart/total.ts"]);
  expect(fileMatches(PATHS, "xyz", 9)).toEqual([]);
});

it("offers the shortest paths before anything is typed, up to the limit", () => {
  expect(fileMatches(PATHS, "", 2)).toEqual(["README.md", "src/shop/cart.ts"]);
});
