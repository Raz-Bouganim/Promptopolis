import { useRef, useState } from "react";

const CONTINUE_MESSAGE = "Continue where you left off.";

/** Messages to agents that are here already. Each agent keeps its own draft. */
export interface Messages {
  draftFor(agentId: string): string;
  setDraft(agentId: string, text: string): void;
  isSending: boolean;
  /** Why the last message to this agent wasn't taken, or `null`. */
  problemFor(agentId: string): string | null;
  send(agentId: string): Promise<void>;
  /** Has an agent that stopped halfway go on. Its draft stays. */
  continueWork(agentId: string): Promise<void>;
}

export function useMessages(): Messages {
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});
  const [problems, setProblems] = useState<Readonly<Record<string, string | null>>>({});
  const [isSending, setIsSending] = useState(false);
  // State only blocks a second send after a render, which a double click can outrun.
  const isBusy = useRef(false);

  const setDraft = (agentId: string, text: string): void =>
    setDrafts((all) => ({ ...all, [agentId]: text }));
  const setProblem = (agentId: string, problem: string | null): void =>
    setProblems((all) => ({ ...all, [agentId]: problem }));

  /** @returns whether the agent took it */
  const deliver = async (agentId: string, text: string): Promise<boolean> => {
    if (!text.trim() || isBusy.current) return false;
    isBusy.current = true;
    setIsSending(true);
    setProblem(agentId, null);
    try {
      const { ok, reason } = await window.promptopolis.followUpAgent({ agentId, text });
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
    draftFor: (agentId) => drafts[agentId] ?? "",
    setDraft,
    isSending,
    problemFor: (agentId) => problems[agentId] ?? null,
    async send(agentId) {
      if (await deliver(agentId, drafts[agentId] ?? "")) setDraft(agentId, "");
    },
    async continueWork(agentId) {
      await deliver(agentId, CONTINUE_MESSAGE);
    },
  };
}
