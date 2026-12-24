import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { readTownChoices, writeTownChoices } from "../town-choices.ts";

const newFile = (): string =>
  join(mkdtempSync(join(tmpdir(), "promptopolis-town-")), "a/town.json");

describe("town choices file", () => {
  it("reads back what it wrote, and nothing before the first write", () => {
    const file = newFile();
    expect(readTownChoices(file)).toEqual({ hidden: [], added: [] });
    writeTownChoices(file, { hidden: ["/a"], added: ["/b"] });
    expect(readTownChoices(file)).toEqual({ hidden: ["/a"], added: ["/b"] });
  });

  it("survives a damaged file", () => {
    const file = newFile();
    writeTownChoices(file, { hidden: [], added: [] });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    writeFileSync(file, "{ nope");
    expect(readTownChoices(file)).toEqual({ hidden: [], added: [] });
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();

    writeFileSync(file, '{"hidden":["/a",3],"added":"x"}');
    expect(readTownChoices(file)).toEqual({ hidden: ["/a"], added: [] });
  });
});
