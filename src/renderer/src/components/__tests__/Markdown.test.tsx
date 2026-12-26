import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown } from "../Markdown.tsx";

describe("Markdown", () => {
  it.each([
    ["**`cart`** is new", "<strong><code>cart</code></strong> is new"],
    ["**the `a*b` rule**", "<strong>the <code>a*b</code> rule</strong>"],
    ["*see `cart`*", "<em>see <code>cart</code></em>"],
    ["`**plain**`", "<code>**plain**</code>"],
  ])("renders code inside other marks: %s", (text, html) => {
    expect(renderToStaticMarkup(<Markdown text={text} />)).toContain(html);
  });
});
