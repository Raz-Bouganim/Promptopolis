// What the user says about lines of a task's changes, until it is sent to the agent.

import { patchLines, type FileChange, type PatchLine } from "./changes.ts";

/** A line of a file before or after the change. */
export interface LineSpot {
  readonly side: "old" | "new";
  /** From 1. */
  readonly line: number;
}

export interface ReviewComment extends LineSpot {
  readonly id: string;
  readonly path: string;
  /** What the line said when the user wrote about it. */
  readonly code: string;
  readonly text: string;
}

/** Where a comment on a line belongs: a line that is still there is in the new file. */
export function spotOf({ old, new: now }: PatchLine): LineSpot {
  return now === null ? { side: "old", line: old ?? 0 } : { side: "new", line: now };
}

export function isAt(line: PatchLine, { side, line: number }: LineSpot): boolean {
  return line[side] === number;
}

/**
 * Finds the line a comment is about after the file changed: the nearest one that says the same.
 *
 * @returns `null` when no line shown says that any more
 */
export function currentSpot(
  { side, line, code }: ReviewComment,
  lines: readonly PatchLine[],
): LineSpot | null {
  const same = lines.flatMap((candidate) => {
    const number = candidate[side];
    return number !== null && candidate.text === code ? [number] : [];
  });
  const [nearest] = same.sort((a, b) => Math.abs(a - line) - Math.abs(b - line));
  return nearest === undefined ? null : { side, line: nearest };
}

/** Comments with the line each is on by now. */
export interface PlacedComments {
  /** In the order of the files and their lines. */
  readonly onLines: readonly ReviewComment[];
  /** What they were about is no longer there. */
  readonly adrift: readonly ReviewComment[];
}

export function placeComments(
  comments: readonly ReviewComment[],
  files: readonly FileChange[],
): PlacedComments {
  const linesOf = new Map(
    files.map((f) => [f.path, f.patch === null ? null : patchLines(f.patch)]),
  );
  const adrift: ReviewComment[] = [];
  const placed = comments.flatMap((comment) => {
    const lines = linesOf.get(comment.path);
    // A long file that isn't read doesn't say where its lines are.
    const spot = lines === null ? comment : currentSpot(comment, lines ?? []);
    if (spot === null) {
      adrift.push(comment);
      return [];
    }
    const { side, line } = spot;
    const isSame = side === comment.side && line === comment.line;
    return [isSame ? comment : { ...comment, side, line }];
  });
  const paths = files.map((f) => f.path);
  const byPlace = (a: ReviewComment, b: ReviewComment): number =>
    paths.indexOf(a.path) - paths.indexOf(b.path) || a.line - b.line;
  return { onLines: placed.sort(byPlace), adrift };
}

/** The message that hands the comments to the agent. */
export function reviewMessage({ onLines, adrift }: PlacedComments): string {
  const comments = [...onLines, ...adrift];
  const entries = comments.map(({ path, side, line, code, text }, i) => {
    const number = side === "old" ? `removed line ${line}` : `line ${line}`;
    const place = i < onLines.length ? number : `a line that has changed since, then ${number}`;
    const body = [`> ${code.trim()}`, ...text.trim().split("\n")];
    return [`${i + 1}. ${path}, ${place}`, ...body.map((row) => `   ${row}`.trimEnd())].join("\n");
  });
  const ask =
    comments.length === 1
      ? "I reviewed your changes and have a comment:"
      : `I reviewed your changes and have ${comments.length} comments:`;
  return [ask, ...entries].join("\n\n");
}
