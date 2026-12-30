import type { ReviewComment } from "../../../../../core/review-comments.ts";
import type { ReviewActions } from "../../../hooks/use-review.ts";
import styles from "./Comment.module.css";

interface CommentNoteProps {
  comment: ReviewComment;
  actions: ReviewActions | null;
}

/** A comment you haven't sent yet. */
export function CommentNote({ comment, actions }: CommentNoteProps): JSX.Element {
  return (
    <div className={styles.comment}>
      <p>{comment.text}</p>
      {actions && (
        <div className={styles.actions}>
          <button className="quiet" onClick={() => actions.edit(comment)}>
            Edit
          </button>
          <button className="quiet" onClick={() => actions.remove(comment.id)}>
            Remove
          </button>
        </div>
      )}
    </div>
  );
}
