import type { SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import type { MessageImage } from "../shared/messages-ipc.ts";

interface Prompt {
  readonly text: string;
  readonly images: readonly MessageImage[];
}

/** The user's side of a session: what `query()` reads messages from. */
export interface PromptQueue extends AsyncIterable<SDKUserMessage> {
  push: (prompt: Prompt) => void;
  /** Ends the session's input once everything pushed so far is read. */
  close: () => void;
}

export function promptQueue(): PromptQueue {
  const waiting: Prompt[] = [];
  let closed = false;
  let wake = (): void => {};

  return {
    push(prompt) {
      waiting.push(prompt);
      wake();
    },
    close() {
      closed = true;
      wake();
    },
    async *[Symbol.asyncIterator]() {
      for (;;) {
        const prompt = waiting.shift();
        if (prompt !== undefined) {
          yield {
            type: "user",
            message: { role: "user", content: contentOf(prompt) },
            parent_tool_use_id: null,
          };
        } else if (closed) {
          return;
        } else {
          await new Promise<void>((resolve) => {
            wake = resolve;
          });
        }
      }
    },
  };
}

/** The API refuses an empty text next to images. */
function contentOf({ text, images }: Prompt): SDKUserMessage["message"]["content"] {
  if (images.length === 0) return text;
  return [
    ...images.map(({ mediaType, data }) => ({
      type: "image" as const,
      source: { type: "base64" as const, media_type: mediaType, data },
    })),
    ...(text === "" ? [] : [{ type: "text" as const, text }]),
  ];
}
