import { copyAround } from "../../../../../core/copies.ts";
import { CopyNote } from "../../CopyNote.tsx";
import type { WorkViewProps } from "../work-view.ts";

/** Where a task's work lies until it is merged. */
export function BranchView({ agent, copies }: WorkViewProps): JSX.Element {
  const copy = copyAround(agent.cwd);
  return (
    <>
      <h3>Where its work is</h3>
      {copy === null && <p>In the project&apos;s own folder: {agent.cwd}</p>}
      {copy !== null && copies.states[copy] === undefined && (
        <p>Git hasn&apos;t read its copy yet.</p>
      )}
      <CopyNote agent={agent} copies={copies} />
    </>
  );
}
