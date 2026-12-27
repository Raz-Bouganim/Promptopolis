import { describe, expect, it } from "vitest";
import { isNextKey } from "../next-key.ts";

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
