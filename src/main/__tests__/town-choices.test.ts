import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { NO_CHOICES, type TownChoices } from "../../core/town.ts";
import { readTownChoices, writeTownChoices } from "../town-choices.ts";

const newFile = (): string =>
  join(mkdtempSync(join(tmpdir(), "promptopolis-town-")), "a/town.json");

describe("town choices file", () => {
  it("reads back what it wrote, and nothing before the first write", () => {
    const file = newFile();
    expect(readTownChoices(file)).toEqual(NO_CHOICES);
    const choices: TownChoices = {
      hidden: ["/a"],
      added: ["/b"],
      berths: { "/b": 0, "/c": 3 },
      trust: { "/b": "auto", "/c": "ask" },
      trusted: ["/b"],
      joined: [["/b", "/c"]],
      apart: [["/a", "/b"]],
    };
    writeTownChoices(file, choices);
    expect(readTownChoices(file)).toEqual(choices);
  });

  it("survives a damaged file", () => {
    const file = newFile();
    writeTownChoices(file, NO_CHOICES);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    writeFileSync(file, "{ nope");
    expect(readTownChoices(file)).toEqual(NO_CHOICES);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();

    writeFileSync(
      file,
      '{"hidden":["/a",3],"added":"x","joined":[["/a"],["/a","/b"],5],"berths":{"/a":1,"/b":1,"/c":-1,"/d":"2","/e":1e9},"trust":{"/a":"auto","/b":"all","/c":1}}',
    );
    expect(readTownChoices(file)).toEqual({
      ...NO_CHOICES,
      hidden: ["/a"],
      berths: { "/a": 1 },
      trust: { "/a": "auto" },
      joined: [["/a", "/b"]],
    });
  });
});
