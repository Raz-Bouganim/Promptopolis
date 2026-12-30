import { CallList } from "../CallList.tsx";
import type { WorkViewProps } from "../work-view.ts";

/** The edits an agent made with its file tools. */
export function ChangesView({ agent }: WorkViewProps): JSX.Element {
  return (
    <>
      <h3>Files it edited</h3>
      <CallList
        calls={agent.journal.filter((call) => call.kind === "write")}
        hasExited={agent.status === "exited"}
        whenEmpty="It hasn't edited any files yet."
      />
      <p>Files that its commands or helpers changed aren&apos;t listed here.</p>
    </>
  );
}
