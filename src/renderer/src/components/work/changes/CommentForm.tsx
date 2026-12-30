import { useEffect, useRef, type KeyboardEvent } from "react";
import type { ReviewComment } from "../../../../../core/review-comments.ts";
import styles from "./Comment.module.css";

interface CommentFormProps {
  comment: ReviewComment;
  onChange: (text: string) => void;
  onKeep: () => void;
  onCancel: () => void;
}

/** Where you write a comment, under its line. */
export function CommentForm({
  comment,
  onChange,
  onKeep,
  onCancel,
}: CommentFormProps): JSX.Element {
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => fieldRef.current?.focus(), [comment.id]);
  return (
    <form
      className={styles.comment}
      onSubmit={(e) => {
        e.preventDefault();
        onKeep();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.nativeEvent.isComposing) return;
        e.preventDefault();
        onCancel();
      }}
    >
      <textarea
        ref={fieldRef}
        rows={2}
        aria-label={`Comment on line ${comment.line}`}
        placeholder="What should change here?"
        value={comment.text}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={submitOnEnter}
      />
      <div className={styles.actions}>
        <button type="submit" disabled={!comment.text.trim()}>
          Add comment
        </button>
        <button type="button" className="quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Shift+Enter starts a new line, and so does Enter while an input method is composing. */
function submitOnEnter(e: KeyboardEvent<HTMLTextAreaElement>): void {
  if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
  e.preventDefault();
  e.currentTarget.form?.requestSubmit();
}
