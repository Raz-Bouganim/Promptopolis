import { describe, expect, it } from "vitest";
import { joinProjects, separateProjects, townLinks, type FoundLink } from "../links.ts";
import { NO_CHOICES } from "../town.ts";

const uses = (from: string, to: string): FoundLink => ({ from, to, reason: "uses" });
const inside = (from: string, to: string): FoundLink => ({ from, to, reason: "inside" });
const town = new Set(["/api", "/web", "/docs"]);

describe("townLinks", () => {
  it("suggests a found link until it is answered either way", () => {
    const found = [uses("/web", "/api"), uses("/docs", "/api")];
    expect(townLinks(found, NO_CHOICES, town).suggested).toEqual(found);

    const joined = joinProjects(NO_CHOICES, "/web", "/api");
    const both = separateProjects(joined, "/docs", "/api");
    expect(townLinks(found, both, town)).toMatchObject({
      suggested: [],
      joined: [["/api", "/web"]],
      apart: [["/api", "/docs"]],
    });
  });

  it("asks once per pair, preferring the stronger reason", () => {
    const found = [inside("/api", "/web"), uses("/web", "/api"), inside("/web", "/api")];
    expect(townLinks(found, NO_CHOICES, town).suggested).toEqual([uses("/web", "/api")]);
  });

  it("leaves out pairs with a project that isn't in the town, but keeps the answer", () => {
    const joined = joinProjects(NO_CHOICES, "/web", "/api");
    const links = townLinks([uses("/docs", "/api")], joined, new Set(["/web", "/docs"]));
    expect(links).toMatchObject({ suggested: [], joined: [], apart: [] });
  });

  it("keeps projects joined when the reason is gone", () => {
    const joined = joinProjects(NO_CHOICES, "/web", "/api");
    expect(townLinks([], joined, town).joined).toEqual([["/api", "/web"]]);
  });

  it("takes a project that several joined ones use for a library, unless it uses one itself", () => {
    const found = [uses("/web", "/api"), uses("/docs", "/api")];
    const one = joinProjects(NO_CHOICES, "/web", "/api");
    const both = joinProjects(one, "/docs", "/api");
    const librariesOf = (links: FoundLink[], choices = both): string[] => [
      ...townLinks(links, choices, town).libraries,
    ];
    expect(librariesOf(found, one)).toEqual([]);
    expect(librariesOf(found)).toEqual(["/api"]);
    expect(librariesOf([...found, uses("/api", "/docs")])).toEqual([]);
  });
});

it("records a pair once, whichever way round, and moves it when the answer changes", () => {
  const twice = joinProjects(joinProjects(NO_CHOICES, "/a", "/b"), "/b", "/a");
  expect(twice.joined).toEqual([["/a", "/b"]]);
  expect(separateProjects(twice, "/b", "/a")).toEqual({ ...NO_CHOICES, apart: [["/a", "/b"]] });
});
