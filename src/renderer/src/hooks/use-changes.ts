import { useEffect, useState } from "react";
import type { ChangesReading, FileChange } from "../../../core/changes.ts";
import type { AgentStatus } from "../../../core/world.ts";
import { pollWhileVisible } from "../poll-while-visible.ts";

/** Each reading compares every file in the folder. */
const PAUSE_MS = 5_000;

const UNREADABLE: ChangesReading = { ok: false, reason: "The changes couldn't be read." };

/**
 * What a task changed, kept up to date while you look. Files that stay the same keep their object.
 *
 * @param whole  - paths of long changes to read anyway
 * @param status - its agent's, because a turn that ends is a reason to look again
 * @returns `null` before the first reading
 */
export function useChanges(
  folder: string,
  whole: readonly string[],
  status: AgentStatus,
): ChangesReading | null {
  const [reading, setReading] = useState<ChangesReading | null>(null);
  // The array is new on every render; the paths in it rarely change.
  const wholeList = JSON.stringify(whole);

  useEffect(() => {
    if (!window.promptopolis) return;
    const paths = JSON.parse(wholeList) as string[];
    return pollWhileVisible(
      () => window.promptopolis.review.readChanges({ folder, whole: paths }),
      (next) => setReading((known) => keepingSame(known, next ?? UNREADABLE)),
      PAUSE_MS,
    );
  }, [folder, wholeList, status]);

  return reading;
}

function keepingSame(known: ChangesReading | null, next: ChangesReading): ChangesReading {
  if (!known?.ok || !next.ok) return next;
  const before = new Map(known.changes.files.map((file) => [file.path, file]));
  const files = next.changes.files.map((file) => {
    const old = before.get(file.path);
    return old && isSame(old, file) ? old : file;
  });
  const isUnchanged =
    files.length === before.size && files.every((file, i) => file === known.changes.files[i]);
  return isUnchanged ? known : { ok: true, changes: { ...next.changes, files } };
}

function isSame(a: FileChange, b: FileChange): boolean {
  return (
    a.patch === b.patch && a.oldPath === b.oldPath && a.added === b.added && a.removed === b.removed
  );
}
