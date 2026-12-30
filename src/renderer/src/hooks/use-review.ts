import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  reviewMessage,
  type LineSpot,
  type PlacedComments,
  type ReviewComment,
} from "../../../core/review-comments.ts";
import {
  changeReviewDraft,
  onReviewDrafts,
  reviewDraft,
  withWritingKept,
  type ReviewDraft,
} from "../review-drafts.ts";

/** What you can do with your comments. Stays the same object for one agent. */
export interface ReviewActions {
  /** Starts a comment. One you were still writing is kept. */
  begin(place: LineSpot & Pick<ReviewComment, "path" | "code">): void;
  write(text: string): void;
  /** Done writing. An empty comment is dropped. */
  keep(): void;
  /** Drops what you were writing. */
  cancel(): void;
  edit(comment: ReviewComment): void;
  remove(id: string): void;
}

export interface Review extends ReviewDraft {
  readonly actions: ReviewActions;
  readonly isSending: boolean;
  /** Why the last ones weren't taken, or `null`. */
  readonly problem: string | null;
  send(comments: PlacedComments): Promise<void>;
}

/** Your comments on the changes of one task. */
export function useReview(agentId: string): Review {
  const draft = useSyncExternalStore(onReviewDrafts, () => reviewDraft(agentId));
  const [isSending, setIsSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // State only blocks a second send after a render, which a double click can outrun.
  const isBusy = useRef(false);
  const actions = useMemo(() => actionsFor(agentId), [agentId]);

  const send = async (comments: PlacedComments): Promise<void> => {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsSending(true);
    setProblem(null);
    try {
      const text = reviewMessage(comments);
      const { ok, reason } = await window.promptopolis.followUpAgent({ agentId, text });
      if (ok) dropSent(agentId, [...comments.onLines, ...comments.adrift]);
      else setProblem(reason ?? "The comments weren't taken.");
    } catch {
      setProblem("The comments couldn't be sent.");
    } finally {
      isBusy.current = false;
      setIsSending(false);
    }
  };

  return { ...draft, actions, isSending, problem, send };
}

function dropSent(agentId: string, sent: readonly ReviewComment[]): void {
  const ids = new Set(sent.map((c) => c.id));
  changeReviewDraft(agentId, ({ comments, writing }) => ({
    comments: comments.filter((c) => !ids.has(c.id)),
    writing,
  }));
}

function actionsFor(agentId: string): ReviewActions {
  const change = (next: (draft: ReviewDraft) => ReviewDraft): void =>
    changeReviewDraft(agentId, next);
  const open = (writing: ReviewComment): void =>
    change((draft) => ({ ...withWritingKept(draft), writing }));
  return {
    begin: (place) => open({ ...place, id: crypto.randomUUID(), text: "" }),
    write: (text) =>
      change(({ comments, writing }) => ({ comments, writing: writing && { ...writing, text } })),
    keep: () => change(withWritingKept),
    cancel: () => change(({ comments }) => ({ comments, writing: null })),
    edit: open,
    remove: (id) =>
      change(({ comments, writing }) => ({
        comments: comments.filter((c) => c.id !== id),
        writing: writing?.id === id ? null : writing,
      })),
  };
}
