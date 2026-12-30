import { CallList } from "../CallList.tsx";
import type { WorkViewProps } from "../work-view.ts";

/** The shell commands an agent ran. */
export function RunView({ agent }: WorkViewProps): JSX.Element {
  return (
    <>
      <h3>Commands it ran</h3>
      <CallList
        calls={agent.journal.filter((call) => call.tool === "Bash")}
        hasExited={agent.status === "exited"}
        whenEmpty="It hasn't run any commands yet."
      />
    </>
  );
}
