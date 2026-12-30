import { useRef, useState } from "react";
import { EMPTY_DRAFT, extrasOf, type MessageDraft } from "../message-draft.ts";

const CONTINUE_MESSAGE = "Continue where you left off.";

/** Messages to agents that are here already. Each agent keeps its own draft. */
export interface Messages {
  draftFor(agentId: string): MessageDraft;
  changeDraft(agentId: string, change: (draft: MessageDraft) => MessageDraft): void;
  isSending: boolean;
  /** Why the last message to this agent wasn't taken, or `null`. */
  problemFor(agentId: string): string | null;
  send(agentId: string): Promise<void>;
  /** Has an agent that stopped halfway go on. Its draft stays. */
  continueWork(agentId: string): Promise<void>;
}

export function useMessages(): Messages {
  const [drafts, setDrafts] = useState<Readonly<Record<string, MessageDraft>>>({});
  const [problems, setProblems] = useState<Readonly<Record<string, string | null>>>({});
  const [isSending, setIsSending] = useState(false);
  // State only blocks a second send after a render, which a double click can outrun.
  const isBusy = useRef(false);

  const changeDraft: Messages["changeDraft"] = (agentId, change) =>
    setDrafts((all) => ({ ...all, [agentId]: change(all[agentId] ?? EMPTY_DRAFT) }));
  const setProblem = (agentId: string, problem: string | null): void =>
    setProblems((all) => ({ ...all, [agentId]: problem }));

  /** @returns whether the agent took it */
  const deliver = async (agentId: string, draft: MessageDraft): Promise<boolean> => {
    const { text, images } = draft;
    if ((!text.trim() && images.length === 0) || isBusy.current) return false;
    isBusy.current = true;
    setIsSending(true);
    setProblem(agentId, null);
    try {
      const { ok, reason } = await window.promptopolis.followUpAgent({
        agentId,
        text,
        ...extrasOf(draft),
      });
      if (!ok) setProblem(agentId, reason ?? "The message wasn't taken.");
      return ok;
    } catch {
      setProblem(agentId, "The message couldn't be sent.");
      return false;
    } finally {
      isBusy.current = false;
      setIsSending(false);
    }
  };

  return {
    draftFor: (agentId) => drafts[agentId] ?? EMPTY_DRAFT,
    changeDraft,
    isSending,
    problemFor: (agentId) => problems[agentId] ?? null,
    async send(agentId) {
      if (await deliver(agentId, drafts[agentId] ?? EMPTY_DRAFT)) {
        changeDraft(agentId, () => EMPTY_DRAFT);
      }
    },
    async continueWork(agentId) {
      await deliver(agentId, { ...EMPTY_DRAFT, text: CONTINUE_MESSAGE });
    },
  };
}
