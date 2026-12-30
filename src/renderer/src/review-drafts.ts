// The comments you haven't sent yet, by agent. Kept outside React, because the view they are
// written in closes when you look at something else.

import type { ReviewComment } from "../../core/review-comments.ts";

export interface ReviewDraft {
  readonly comments: readonly ReviewComment[];
  /** The one you are writing now. */
  readonly writing: ReviewComment | null;
}

const EMPTY: ReviewDraft = { comments: [], writing: null };
const drafts = new Map<string, ReviewDraft>();
const listeners = new Set<() => void>();

export function reviewDraft(agentId: string): ReviewDraft {
  return drafts.get(agentId) ?? EMPTY;
}

export function changeReviewDraft(
  agentId: string,
  change: (draft: ReviewDraft) => ReviewDraft,
): void {
  drafts.set(agentId, change(reviewDraft(agentId)));
  for (const listener of listeners) listener();
}

export function onReviewDrafts(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The draft with what you were writing among its comments, unless that is empty. */
export function withWritingKept({ comments, writing }: ReviewDraft): ReviewDraft {
  if (!writing?.text.trim()) return { comments, writing: null };
  const isEdit = comments.some((c) => c.id === writing.id);
  return {
    comments: isEdit
      ? comments.map((c) => (c.id === writing.id ? writing : c))
      : [...comments, writing],
    writing: null,
  };
}
