import { Suspense, lazy, memo } from "react";
import { patchLines, type FileChange } from "../../../../../core/changes.ts";
import type { ReviewComment } from "../../../../../core/review-comments.ts";
import type { EditorModel } from "../../../hooks/use-editor.ts";
import type { ReviewActions } from "../../../hooks/use-review.ts";
import { Counts } from "./Counts.tsx";
import styles from "./FileSection.module.css";

/** Loaded when first needed, because it brings a highlighter for every language. */
const PatchView = lazy(() => import("./PatchView.tsx"));

interface FileSectionProps {
  root: string;
  file: FileChange;
  /** On any file. */
  comments: readonly ReviewComment[];
  /** The comment you are writing on this file. */
  writing: ReviewComment | null;
  /** `null` when nobody is there to take comments. */
  actions: ReviewActions | null;
  onOpen: EditorModel["open"];
  onShowWhole: (path: string) => void;
}

/** One changed file. */
export const FileSection = memo(function FileSection({
  root,
  file,
  comments,
  writing,
  actions,
  onOpen,
  onShowWhole,
}: FileSectionProps): JSX.Element {
  const { path, oldPath, added, removed, isDeleted, patch } = file;
  const open = (line: number): void => onOpen({ root, path, line });
  const isText = added !== null && removed !== null;
  return (
    <section className={styles.file} aria-label={path}>
      <header className={styles.head}>
        <h4>
          {oldPath !== null && <span className={styles.old}>{oldPath} → </span>}
          {path}
        </h4>
        {isDeleted && <span>deleted</span>}
        {isText && <Counts added={added} removed={removed} />}
        {!isDeleted && (
          <button className="quiet" onClick={() => open(firstChange(patch))}>
            Open
          </button>
        )}
      </header>
      {!isText && <p>This file isn&apos;t text, so its lines can&apos;t be shown.</p>}
      {isText && added + removed === 0 && <p>{oldPath ? "Moved only." : "No changed lines."}</p>}
      {isText && patch === null && (
        <button onClick={() => onShowWhole(path)}>Show its {added + removed} changed lines</button>
      )}
      {isText && patch !== null && added + removed > 0 && (
        <Suspense fallback={<p>Opening…</p>}>
          <PatchView
            path={path}
            patch={patch}
            comments={comments}
            writing={writing}
            actions={actions}
            onOpen={isDeleted ? null : open}
          />
        </Suspense>
      )}
    </section>
  );
});

function firstChange(patch: string | null): number {
  const lines = patchLines(patch ?? "");
  return lines.find((line) => line.old === null)?.new ?? lines[0]?.new ?? 1;
}
