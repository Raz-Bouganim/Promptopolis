import { describe, expect, it } from "vitest";
import { completeToken, fileMention, openToken } from "../open-token.ts";

const atEnd = (text: string): ReturnType<typeof openToken> => openToken(text, text.length);

describe("openToken", () => {
  it("finds a command only at the start", () => {
    expect(atEnd("/rev")).toEqual({ kind: "command", query: "rev", start: 0 });
    expect(atEnd("  /")).toEqual({ kind: "command", query: "", start: 2 });
    expect(atEnd("see /rev")).toBeNull();
    expect(atEnd("/review the")).toBeNull();
  });

  it("finds a file after a space or a new line, not inside a word", () => {
    expect(atEnd("look at @src/ca")).toEqual({ kind: "file", query: "src/ca", start: 8 });
    expect(atEnd("look\n@")).toEqual({ kind: "file", query: "", start: 5 });
    expect(atEnd("ada@example")).toBeNull();
    expect(atEnd("@src/cart.ts and")).toBeNull();
  });

  it("goes on through the spaces of a quoted path until the quote closes", () => {
    expect(atEnd('see @"my fi')).toEqual({ kind: "file", query: "my fi", start: 4 });
    expect(atEnd('see @"my file.txt"')).toBeNull();
  });

  it("looks at the caret, not at the end", () => {
    expect(openToken("see @ca please", 7)).toMatchObject({ query: "ca", start: 4 });
  });
});

describe("completeToken", () => {
  it("replaces what was typed and keeps the rest", () => {
    const text = "see @ca please";
    const done = completeToken(text, 7, openToken(text, 7)!, fileMention("src/cart.ts"));
    expect(done).toEqual({ text: "see @src/cart.ts please", caret: 17 });
  });

  it("quotes a path with a space", () => {
    const text = 'see @"my';
    const done = completeToken(text, 8, atEnd(text)!, fileMention("docs/my file.txt"));
    expect(done.text).toBe('see @"docs/my file.txt" ');
  });
});
