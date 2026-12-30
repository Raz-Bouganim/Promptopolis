// What a task changed, file by file, as git tells it.

/** How long a change may be before it is only shown when asked for. */
export const LONG_CHANGE_LINES = 1_500;

export interface FileChange {
  /** From the top of the repository, with `/`. */
  readonly path: string;
  /** Where it was before it moved, or `null`. */
  readonly oldPath: string | null;
  /** `null`, like `removed`, for a file that isn't text. */
  readonly added: number | null;
  readonly removed: number | null;
  readonly isDeleted: boolean;
  /** As git writes it. `null` when it is long and wasn't asked for. */
  readonly patch: string | null;
}

export interface Changes {
  /** The top folder of the repository, which the paths start from. */
  readonly root: string;
  /** Everything since the task's copy was made. Otherwise what isn't committed in a shared folder. */
  readonly isWholeTask: boolean;
  readonly files: readonly FileChange[];
}

/** `reason` is for the user. */
export type ChangesReading =
  | { readonly ok: true; readonly changes: Changes }
  | { readonly ok: false; readonly reason: string };

/** One line of a patch. A line that didn't change has both numbers. */
export interface PatchLine {
  readonly old: number | null;
  readonly new: number | null;
  readonly text: string;
}

/** The lines a patch shows, in order. */
export function patchLines(patch: string): readonly PatchLine[] {
  const lines: PatchLine[] = [];
  let oldLine = 0;
  let newLine = 0;
  let isInHunk = false;
  for (const row of patch.split("\n")) {
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(row);
    if (hunk) {
      oldLine = Number(hunk[1]);
      newLine = Number(hunk[2]);
      isInHunk = true;
      continue;
    }
    // A second patch for the same file starts with a header of its own.
    if (row.startsWith("diff --git ")) isInHunk = false;
    if (!isInHunk) continue;
    const text = row.slice(1);
    if (row.startsWith("+")) lines.push({ old: null, new: newLine++, text });
    else if (row.startsWith("-")) lines.push({ old: oldLine++, new: null, text });
    else if (row.startsWith(" ")) lines.push({ old: oldLine++, new: newLine++, text });
  }
  return lines;
}
