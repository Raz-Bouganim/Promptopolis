import { describe, expect, it } from "vitest";
import { digitPressed, isMapKey, isNextKey } from "../shortcuts.ts";

type Press = Parameters<typeof isNextKey>[0];

const press = (key: string, code: string, held: Partial<Press> = {}): Press => ({
  key,
  code,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  repeat: false,
  isComposing: false,
  ...held,
});

describe("isNextKey", () => {
  it("takes N, but not while typing", () => {
    expect(isNextKey(press("n", "KeyN"), false)).toBe(true);
    expect(isNextKey(press("n", "KeyN"), true)).toBe(false);
  });

  it("takes Command+J and Ctrl+J anywhere, and leaves Command+N alone", () => {
    expect(isNextKey(press("j", "KeyJ", { metaKey: true }), true)).toBe(true);
    expect(isNextKey(press("j", "KeyJ", { ctrlKey: true }), false)).toBe(true);
    expect(isNextKey(press("n", "KeyN", { metaKey: true }), false)).toBe(false);
  });

  it("works on a Hebrew layout, and follows the letter on other Latin ones", () => {
    expect(isNextKey(press("מ", "KeyN"), false)).toBe(true);
    expect(isNextKey(press("b", "KeyN"), false)).toBe(false);
    expect(isNextKey(press("n", "KeyL"), false)).toBe(true);
  });

  it("goes one step per press", () => {
    expect(isNextKey(press("n", "KeyN", { repeat: true }), false)).toBe(false);
  });
});

describe("isMapKey", () => {
  it("takes M, and Command+B while typing, but leaves Command+M alone", () => {
    expect(isMapKey(press("m", "KeyM"), false)).toBe(true);
    expect(isMapKey(press("m", "KeyM"), true)).toBe(false);
    expect(isMapKey(press("b", "KeyB", { metaKey: true }), true)).toBe(true);
    expect(isMapKey(press("m", "KeyM", { metaKey: true }), false)).toBe(false);
  });
});

describe("digitPressed", () => {
  it("takes a digit, and while typing only with Command or Ctrl", () => {
    expect(digitPressed(press("2", "Digit2"), false)).toBe(2);
    expect(digitPressed(press("2", "Digit2"), true)).toBeNull();
    expect(digitPressed(press("2", "Digit2", { metaKey: true }), true)).toBe(2);
    expect(digitPressed(press("2", "Digit2", { ctrlKey: true }), true)).toBe(2);
  });

  it("works on a French layout, where the bare key types a letter", () => {
    expect(digitPressed(press("é", "Digit2"), false)).toBe(2);
  });

  it("leaves Shift and Option combinations alone", () => {
    expect(digitPressed(press("@", "Digit2", { shiftKey: true }), false)).toBeNull();
    expect(digitPressed(press("™", "Digit2", { altKey: true }), false)).toBeNull();
  });
});
