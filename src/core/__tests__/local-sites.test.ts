import { describe, expect, it } from "vitest";
import { localSite, siteLabel, sitesIn } from "../local-sites.ts";

describe("localSite", () => {
  it.each([
    ["3000", "http://localhost:3000/"],
    [" localhost:5173/a?b=1 ", "http://localhost:5173/a?b=1"],
    ["https://127.0.0.1:8443", "https://127.0.0.1:8443/"],
    ["http://[::1]:3000/", "http://[::1]:3000/"],
    ["http://0.0.0.0:8000", "http://localhost:8000/"],
    ["shop.localhost:3000", "http://shop.localhost:3000/"],
  ])("opens %s", (typed, url) => {
    expect(localSite(typed)).toBe(url);
  });

  it.each([
    "example.com",
    "http://localhost.example.com",
    "http://localhost@example.com",
    "http://me:secret@localhost:3000",
    "http://127.0.0.1.example.com",
    "http://192.168.1.4:3000",
    "http://169.254.169.254/",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "about:blank",
    "data:text/html,x",
    "",
  ])("refuses %s", (typed) => {
    expect(localSite(typed)).toBeNull();
  });
});

describe("sitesIn", () => {
  it("reads through colors", () => {
    const vite =
      "  \u001b[32m➜\u001b[39m  Local:   \u001b[36mhttp://localhost:\u001b[1m5173\u001b[22m/\u001b[39m\r\n";
    expect(sitesIn(vite)).toEqual(["http://localhost:5173/"]);
  });

  it("waits for the end of an address that is still arriving", () => {
    expect(sitesIn("on http://localhost:51")).toEqual([]);
  });

  it("names each once and leaves out other computers", () => {
    const text = "http://localhost:3000. http://localhost:3000/ http://192.168.1.4:3000 \n";
    expect(sitesIn(text)).toEqual(["http://localhost:3000/"]);
  });
});

describe("siteLabel", () => {
  it("leaves out what everyone knows", () => {
    expect(siteLabel("http://localhost:3000/")).toBe("localhost:3000");
    expect(siteLabel("http://localhost:3000/cart")).toBe("localhost:3000/cart");
  });
});
