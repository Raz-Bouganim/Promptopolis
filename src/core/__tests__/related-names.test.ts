import { describe, expect, it } from "vitest";
import { relatedByName } from "../related-names.ts";

const pairsIn = (...names: string[]): string[] =>
  relatedByName(names.map((name) => ({ project: name, name }))).map((p) => `${p.from} ${p.to}`);

describe("relatedByName", () => {
  it("pairs the parts of one product", () => {
    expect(pairsIn("shop-app-frontend", "notes", "shop-app-backend")).toEqual([
      "shop-app-backend shop-app-frontend",
    ]);
    expect(pairsIn("shop", "ShopApi", "shop_ios")).toEqual(["ShopApi shop", "shop_ios shop"]);
  });

  it("leaves out projects that only start with the same word", () => {
    expect(pairsIn("shop-recipes", "shop-api")).toEqual([]);
    expect(pairsIn("web-crawler", "web-games")).toEqual([]);
  });

  it("leaves out two folders with the same name", () => {
    expect(pairsIn("shop-api", "Shop API")).toEqual([]);
  });
});
