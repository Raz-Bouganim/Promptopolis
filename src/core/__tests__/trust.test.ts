import { describe, expect, it } from "vitest";
import { trustIn, trustNote } from "../trust.ts";

describe("trustIn", () => {
  it("asks in a project the user hasn't set", () => {
    expect(trustIn({ "/shop": "auto" }, "/shop")).toBe("auto");
    expect(trustIn({ "/shop": "auto" }, "/other")).toBe("ask");
  });
});

describe("trustNote", () => {
  it("says what the session does, not what was chosen", () => {
    expect(trustNote(null, "auto")).toBeNull();
    expect(trustNote("auto", "ask")).toBe("auto mode");
    expect(trustNote("ask", "ask")).toBe("asks you first");
    expect(trustNote("ask", "auto")).toContain("isn't available");
  });
});
