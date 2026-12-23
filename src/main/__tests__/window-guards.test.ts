import { describe, expect, it } from "vitest";
import { isAppPage } from "../window-guards.ts";

const DEV = "http://localhost:5173";
const BUILT = "file:///Applications/Promptopolis/out/renderer/index.html";

describe("isAppPage", () => {
  it("allows the app's own page, with or without a query or hash", () => {
    expect(isAppPage("http://localhost:5173/", DEV)).toBe(true);
    expect(isAppPage("http://localhost:5173/?t=1#town", DEV)).toBe(true);
    expect(isAppPage(BUILT, BUILT)).toBe(true);
    expect(isAppPage(`${BUILT}#town`, BUILT)).toBe(true);
  });

  it("rejects other sites, including lookalikes of the dev server", () => {
    expect(isAppPage("https://example.com/", DEV)).toBe(false);
    expect(isAppPage("https://localhost:5173/", DEV)).toBe(false);
    expect(isAppPage("http://localhost:5174/", DEV)).toBe(false);
    expect(isAppPage("http://localhost:5173@example.com/", DEV)).toBe(false);
    expect(isAppPage("http://localhost:5173.example.com/", DEV)).toBe(false);
  });

  it("rejects other local files, such as one dropped on the window", () => {
    expect(isAppPage("file:///Users/x/Downloads/page.html", BUILT)).toBe(false);
    expect(
      isAppPage("file://server/Applications/Promptopolis/out/renderer/index.html", BUILT),
    ).toBe(false);
  });

  it("rejects script, data and unparseable URLs", () => {
    expect(isAppPage("javascript:alert(1)", BUILT)).toBe(false);
    expect(isAppPage("data:text/html,hi", BUILT)).toBe(false);
    expect(isAppPage("not a url", BUILT)).toBe(false);
  });
});
