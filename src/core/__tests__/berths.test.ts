import { describe, expect, it } from "vitest";
import { withBerths } from "../berths.ts";

describe("withBerths", () => {
  it("hands out berths from the middle, in order", () => {
    expect(withBerths({}, ["/a", "/b", "/a"])).toEqual({ "/a": 0, "/b": 1 });
  });

  it("never moves a project, whatever the order is later", () => {
    const first = withBerths({}, ["/a", "/b"]);
    expect(withBerths(first, ["/c", "/b", "/a"])).toEqual({ "/a": 0, "/b": 1, "/c": 2 });
  });

  it("fills gaps, and keeps the berth of a project that is away", () => {
    expect(withBerths({ "/away": 0, "/b": 2 }, ["/c", "/d"])).toEqual({
      "/away": 0,
      "/b": 2,
      "/c": 1,
      "/d": 3,
    });
  });

  it("returns the same berths when nobody is new", () => {
    const berths = { "/a": 4 };
    expect(withBerths(berths, ["/a"])).toBe(berths);
  });
});
