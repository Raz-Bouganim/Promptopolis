// The lines of one changed file. `@pierre/diffs` draws them in a shadow root, which the keyboard
// can't reach, so this moves a marked line itself. Verified live, not unit-tested.

import { FileDiff, type FileDiffOptions } from "@pierre/diffs/react";
import { parsePatchFiles, type DiffLineAnnotation, type FileDiffMetadata } from "@pierre/diffs";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { patchLines } from "../../../../../core/changes.ts";
import {
  isAt,
  spotOf,
  type LineSpot,
  type ReviewComment,
} from "../../../../../core/review-comments.ts";
import type { ReviewActions } from "../../../hooks/use-review.ts";
import { CommentForm } from "./CommentForm.tsx";
import { CommentNote } from "./CommentNote.tsx";
import styles from "./PatchView.module.css";

interface PatchViewProps {
  path: string;
  patch: string;
  /** On any file. */
  comments: readonly ReviewComment[];
  writing: ReviewComment | null;
  /** `null` when nobody is there to take comments. */
  actions: ReviewActions | null;
  /** Opens the file in the editor. `null` when it is gone. */
  onOpen: ((line: number) => void) | null;
}

const SIDES = { old: "deletions", new: "additions" } as const;

/** Keeps the marked line clear of the file's name above and your comments below. */
const SCROLL_ROOM = "[data-line] { scroll-margin: 56px 0 96px; }";

export default function PatchView({
  path,
  patch,
  comments,
  writing,
  actions,
  onOpen,
}: PatchViewProps): JSX.Element {
  const paneRef = useRef<HTMLDivElement>(null);
  /** The marked line, while the keyboard is here. */
  const [at, setAt] = useState<number | null>(null);
  const lines = useMemo(() => patchLines(patch), [patch]);
  const diffs = useMemo(
    () =>
      parsePatchFiles(patch)
        .flatMap(({ files }) => files)
        .map((file): FileDiffMetadata => ({ ...file, name: path })),
    [patch, path],
  );

  const options = useMemo((): FileDiffOptions<ReviewComment, undefined> => {
    const beginAt = (side: LineSpot["side"], line: number): void => {
      const index = lines.findIndex((candidate) => isAt(candidate, { side, line }));
      const code = lines[index]?.text;
      if (code === undefined) return;
      setAt(index);
      actions?.begin({ path, side, line, code });
    };
    return {
      theme: "pierre-light",
      themeType: "light",
      diffStyle: "unified",
      overflow: "wrap",
      disableFileHeader: true,
      unsafeCSS: SCROLL_ROOM,
      enableGutterUtility: actions !== null,
      lineHoverHighlight: actions === null ? "disabled" : "number",
      onLineNumberClick: ({ annotationSide, lineNumber }) =>
        beginAt(annotationSide === "deletions" ? "old" : "new", lineNumber),
      onGutterUtilityClick: ({ side, start }) =>
        beginAt(side === "deletions" ? "old" : "new", start),
    };
  }, [lines, path, actions]);

  const annotations = useMemo((): DiffLineAnnotation<ReviewComment>[] => {
    const shown = comments.filter((c) => c.path === path && c.id !== writing?.id);
    return [...shown, ...(writing ? [writing] : [])].map((comment) => ({
      side: SIDES[comment.side],
      lineNumber: comment.line,
      metadata: comment,
    }));
  }, [comments, writing, path]);

  const marked = at === null ? undefined : lines[Math.min(at, lines.length - 1)];
  const spot = marked && spotOf(marked);

  useEffect(() => {
    if (at === null) return;
    // The line is marked in the frame after this render.
    const frame = requestAnimationFrame(() => {
      for (const host of Array.from(paneRef.current?.children ?? [])) {
        host.shadowRoot
          ?.querySelector("[data-line][data-selected-line]")
          ?.scrollIntoView({ block: "nearest" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [at]);

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.target !== e.currentTarget || e.metaKey || e.ctrlKey || e.altKey) return;
    const from = Math.min(at ?? 0, lines.length - 1);
    if (e.key === "ArrowDown") setAt(Math.min(from + 1, lines.length - 1));
    else if (e.key === "ArrowUp") setAt(Math.max(from - 1, 0));
    else if (e.key === "Enter" && marked && spot) {
      actions?.begin({ path, ...spot, code: marked.text });
    } else if (e.key.toLowerCase() === "o" && onOpen) onOpen(marked?.new ?? 1);
    else return;
    e.preventDefault();
  };

  const backToLines = (): void => paneRef.current?.focus({ preventScroll: true });

  return (
    <div
      className={styles.pane}
      ref={paneRef}
      tabIndex={0}
      role="group"
      aria-label={`Changed lines of ${path}. Arrow keys move${actions ? ", Enter comments" : ""}${onOpen ? ", O opens the line in your editor" : ""}.`}
      onFocus={(e) => {
        if (e.target === e.currentTarget) setAt((line) => line ?? 0);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setAt(null);
      }}
      onKeyDown={onKeyDown}
    >
      {diffs.map((diff, i) => (
        <FileDiff
          key={i}
          fileDiff={diff}
          options={options}
          lineAnnotations={annotations}
          selectedLines={spot ? { start: spot.line, end: spot.line, side: SIDES[spot.side] } : null}
          renderAnnotation={({ metadata: comment }) =>
            actions && comment.id === writing?.id ? (
              <CommentForm
                comment={writing}
                onChange={(text) => actions.write(text)}
                onKeep={() => {
                  actions.keep();
                  backToLines();
                }}
                onCancel={() => {
                  actions.cancel();
                  backToLines();
                }}
              />
            ) : (
              <CommentNote comment={comment} actions={actions} />
            )
          }
        />
      ))}
      <p className={styles.spoken} aria-live="polite">
        {marked &&
          `${marked.new === null ? "Removed" : marked.old === null ? "Added" : "Same"}: ${marked.text}`}
      </p>
    </div>
  );
}
