import type { PlacedComments, ReviewComment } from "../../../../../core/review-comments.ts";
import type { Review } from "../../../hooks/use-review.ts";
import { CommentForm } from "./CommentForm.tsx";
import styles from "./ReviewBar.module.css";

interface ReviewBarProps {
  review: Review;
  placed: PlacedComments;
  /** What you are writing, when its line went away meanwhile. */
  writing: ReviewComment | null;
  /** Why the agent can't take comments now, or `null`. */
  whyNot: string | null;
}

/** Your comments together, and the button that sends them. */
export function ReviewBar({ review, placed, writing, whyNot }: ReviewBarProps): JSX.Element | null {
  const { actions } = review;
  const adrift = placed.adrift.filter((comment) => comment.id !== writing?.id);
  const count = placed.onLines.length + placed.adrift.length;
  if (count === 0 && writing === null) return null;
  return (
    <footer className={styles.bar}>
      {writing && (
        <>
          <p className={styles.adrift}>
            The line you are writing about in {writing.path} has changed.
          </p>
          <CommentForm
            comment={writing}
            onChange={(text) => actions.write(text)}
            onKeep={() => actions.keep()}
            onCancel={() => actions.cancel()}
          />
        </>
      )}
      {adrift.map((comment) => (
        <p key={comment.id} className={styles.adrift}>
          On a line of {comment.path} that has changed since: “{comment.text}”
          <button className="quiet" onClick={() => actions.remove(comment.id)}>
            Remove
          </button>
        </p>
      ))}
      {count > 0 && (
        <div className={styles.send}>
          <button
            className="primary"
            disabled={review.isSending || whyNot !== null}
            onClick={() => void review.send(placed)}
          >
            Send {count} comment{count === 1 ? "" : "s"}
          </button>
          <span>{whyNot ?? "The agent gets them as one message."}</span>
        </div>
      )}
      {review.problem && <p role="alert">{review.problem}</p>}
    </footer>
  );
}
