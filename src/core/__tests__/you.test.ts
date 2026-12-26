import { describe, expect, it } from "vitest";
import { FIRST_LOOK, introduction, youFrom } from "../you.ts";

const raz = { name: "Raz", role: "Prefers small changes", look: FIRST_LOOK };

describe("youFrom", () => {
  it("reads back what was saved", () => {
    expect(youFrom(JSON.parse(JSON.stringify(raz)))).toEqual(raz);
  });

  it("finds no character in a file without a name", () => {
    for (const saved of [null, "x", [], {}, { name: "  " }, { name: 3 }]) {
      expect(youFrom(saved)).toBeNull();
    }
  });

  it("falls back for a look it doesn't know", () => {
    expect(youFrom({ name: "Raz", look: { skin: "plaid", hair: "teal" } })).toEqual({
      name: "Raz",
      role: "",
      look: { ...FIRST_LOOK, hair: "teal" },
    });
  });
});

describe("introduction", () => {
  it("tells agents the role in the user's words", () => {
    expect(introduction(raz)).toContain("Raz");
    expect(introduction(raz)).toContain("Prefers small changes");
  });

  it("says nothing without a role", () => {
    expect(introduction(null)).toBeNull();
    expect(introduction({ ...raz, role: "" })).toBeNull();
  });
});
