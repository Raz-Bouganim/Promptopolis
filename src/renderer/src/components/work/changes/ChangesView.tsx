import { useCallback, useMemo, useState } from "react";
import type { Changes } from "../../../../../core/changes.ts";
import { placeComments } from "../../../../../core/review-comments.ts";
import type { AgentState } from "../../../../../core/world.ts";
import { useChanges } from "../../../hooks/use-changes.ts";
import { useEditor } from "../../../hooks/use-editor.ts";
import { useReview, type Review } from "../../../hooks/use-review.ts";
import { CallList } from "../CallList.tsx";
import type { WorkViewProps } from "../work-view.ts";
import { ChangesSummary } from "./ChangesSummary.tsx";
import { FileSection } from "./FileSection.tsx";
import { ReviewBar } from "./ReviewBar.tsx";

/** Every line a task changed, and your comments on them. */
export function ChangesView({ agent }: WorkViewProps): JSX.Element {
  // A helper works for its task's agent, which is the one that takes messages.
  const review = useReview(agent.parentAgentId ?? agent.id);
  const { comments, writing } = review;
  const [opened, setOpened] = useState<readonly string[]>([]);
  const commented = [...comments, ...(writing ? [writing] : [])].map((c) => c.path);
  const whole = [...new Set([...opened, ...commented])].sort();
  const reading = useChanges(agent.cwd, whole, agent.status);
  const showWhole = useCallback((path: string) => setOpened((paths) => [...paths, path]), []);

  if (reading === null) return <p>Reading the changes…</p>;
  if (reading.ok) {
    return (
      <ChangedFiles
        agent={agent}
        changes={reading.changes}
        review={review}
        onShowWhole={showWhole}
      />
    );
  }
  return (
    <>
      <p>{reading.reason}</p>
      <h3>Files it edited</h3>
      <CallList
        calls={agent.journal.filter((call) => call.kind === "write")}
        hasExited={agent.status === "exited"}
        whenEmpty="It hasn't edited any files."
      />
    </>
  );
}

interface ChangedFilesProps {
  agent: AgentState;
  changes: Changes;
  review: Review;
  onShowWhole: (path: string) => void;
}

function ChangedFiles({ agent, changes, review, onShowWhole }: ChangedFilesProps): JSX.Element {
  const editor = useEditor();
  const { root, files } = changes;
  const { comments, writing, actions } = review;
  const placed = useMemo(() => placeComments(comments, files), [comments, files]);
  const beingWritten = placeComments(writing ? [writing] : [], files);
  const onLine = beingWritten.onLines[0] ?? null;
  const hasEnded = agent.parentAgentId === null && agent.status === "exited";
  return (
    <>
      <ChangesSummary changes={changes} editor={editor} canComment={!hasEnded} />
      {files.map((file) => (
        <FileSection
          key={file.path}
          root={root}
          file={file}
          comments={placed.onLines}
          writing={onLine?.path === file.path ? onLine : null}
          actions={hasEnded ? null : actions}
          onOpen={editor.open}
          onShowWhole={onShowWhole}
        />
      ))}
      <ReviewBar
        review={review}
        placed={placed}
        writing={beingWritten.adrift[0] ?? null}
        whyNot={whyNotNow(agent)}
      />
    </>
  );
}

/** Why an agent can't take comments now, or `null`. */
function whyNotNow({ status, parentAgentId }: AgentState): string | null {
  if (status === "blocked") return "Answer its request first.";
  if (status === "exited" && parentAgentId === null) return "Its session has ended.";
  return null;
}
