import type { SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";

/** The user's side of a session: what `query()` reads messages from. */
export interface PromptQueue extends AsyncIterable<SDKUserMessage> {
  push: (text: string) => void;
  /** Ends the session's input once everything pushed so far is read. */
  close: () => void;
}

export function promptQueue(): PromptQueue {
  const waiting: string[] = [];
  let closed = false;
  let wake = (): void => {};

  return {
    push(text) {
      waiting.push(text);
      wake();
    },
    close() {
      closed = true;
      wake();
    },
    async *[Symbol.asyncIterator]() {
      for (;;) {
        const text = waiting.shift();
        if (text !== undefined) {
          yield {
            type: "user",
            message: { role: "user", content: text },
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
