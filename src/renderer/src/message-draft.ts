import type { MessageExtras, MessageImage } from "../../shared/messages-ipc.ts";

/** A message being written. */
export interface MessageDraft {
  readonly text: string;
  readonly images: readonly MessageImage[];
  /** `null` = the one it has. */
  readonly model: string | null;
}

export const EMPTY_DRAFT: MessageDraft = { text: "", images: [], model: null };

export function extrasOf({ images, model }: MessageDraft): MessageExtras {
  return { ...(images.length > 0 && { images }), ...(model !== null && { model }) };
}
