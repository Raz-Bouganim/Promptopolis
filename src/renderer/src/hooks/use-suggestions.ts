import { useEffect, useState } from "react";
import { completeToken, fileMention, openToken } from "../../../core/open-token.ts";
import { commandMatches } from "../../../core/session-choices.ts";
import type { ChoicesReading } from "./use-session-choices.ts";

const MAX_COMMANDS = 8;

export interface Suggestion {
  /** What goes into the message. */
  readonly completion: string;
  readonly label: string;
  readonly detail: string;
  /** All there is to say, for a tooltip. */
  readonly hint: string;
}

/** What can finish the `@file` or `/command` at the caret. */
export interface Suggestions {
  readonly isOpen: boolean;
  readonly items: readonly Suggestion[];
  /** Said below the items, or instead of them. */
  readonly note: string | null;
  readonly chosen: number;
  /** Goes round at either end. */
  move: (by: number) => void;
  /** @returns the text with the item in it, and where the caret goes; `null` without items */
  complete: (item?: Suggestion) => { text: string; caret: number } | null;
  dismiss: () => void;
}

/** Where an agent's messages look for files. */
export interface FilePlace {
  readonly folder: string;
  readonly onlyCommitted: boolean;
}

export function useSuggestions(
  text: string,
  caret: number,
  { folder, onlyCommitted }: FilePlace,
  choices: ChoicesReading,
): Suggestions {
  const token = openToken(text, caret);
  const fileQuery = token?.kind === "file" ? token.query : null;
  const files = useFiles(folder, fileQuery, onlyCommitted);
  /** The token the user closed the list for. */
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [choice, setChoice] = useState({ of: "", at: 0 });

  const { items, note } =
    token?.kind === "command"
      ? commandSuggestions(choices, token.query)
      : { items: (files ?? []).map(fileSuggestion), note: fileNote(folder, files) };
  const key = token ? `${token.kind} ${token.start}` : null;
  const typed = `${key} ${token?.query}`;
  const chosen = choice.of === typed && choice.at < items.length ? choice.at : 0;

  return {
    isOpen: key !== null && dismissed !== key && (items.length > 0 || note !== null),
    items,
    note,
    chosen,
    move: (by) =>
      setChoice({ of: typed, at: (chosen + by + items.length) % Math.max(1, items.length) }),
    complete(item = items[chosen]) {
      return token && item ? completeToken(text, caret, token, item.completion) : null;
    },
    dismiss: () => setDismissed(key),
  };
}

function commandSuggestions(
  choices: ChoicesReading,
  query: string,
): Pick<Suggestions, "items" | "note"> {
  if (choices === "loading") return { items: [], note: "Reading the commands…" };
  if (choices === "failed") return { items: [], note: "Claude Code couldn't list its commands." };
  const items = commandMatches(choices.commands, query, MAX_COMMANDS).map((c) => ({
    completion: `/${c.name}`,
    label: `/${c.name}`,
    detail: c.description,
    hint: `/${c.name} ${c.argumentHint}\n${c.description}`,
  }));
  const isPartial = items.length > 0 && choices.leavesOutProject;
  return {
    items,
    note: isPartial
      ? "This project's own commands work only for agents started after you trust it."
      : null,
  };
}

function fileSuggestion(path: string): Suggestion {
  const cut = path.lastIndexOf("/") + 1;
  return {
    completion: fileMention(path),
    label: path.slice(cut),
    detail: path.slice(0, cut),
    hint: path,
  };
}

function fileNote(folder: string, files: readonly string[] | null): string | null {
  if (!folder) return "Choose a project first.";
  return files?.length === 0 ? "No file matches." : null;
}

/** @returns `null` until the first answer for a folder, then the last answer while the next loads */
function useFiles(
  folder: string,
  query: string | null,
  onlyCommitted: boolean,
): readonly string[] | null {
  const [found, setFound] = useState<{ folder: string; files: readonly string[] } | null>(null);
  useEffect(() => {
    if (!folder || query === null || !window.promptopolis) return;
    let isStale = false;
    void window.promptopolis
      .findFiles({ folder, query, onlyCommitted })
      .catch((error: unknown) => {
        console.warn("the project's files couldn't be read", error);
        return [];
      })
      .then((files) => {
        if (!isStale) setFound({ folder, files });
      });
    return () => {
      isStale = true;
    };
  }, [folder, query, onlyCommitted]);
  return found?.folder === folder ? found.files : null;
}
