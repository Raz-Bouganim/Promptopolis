import { CallList } from "../CallList.tsx";
import type { WorkViewProps } from "../work-view.ts";

/** Every tool call of the task's agent. */
export function JournalView({ agent }: WorkViewProps): JSX.Element {
  return (
    <CallList
      calls={agent.journal}
      hasExited={agent.status === "exited"}
      whenEmpty="It hasn't used any tools yet."
    />
  );
}
