// What you can do where you are, over the map's top left corner.

import type { ReactNode, RefObject } from "react";
import { isEmpty, type OutsideSession } from "../../../core/town.ts";
import type { TownModel } from "../hooks/use-town.ts";
import styles from "./MapActions.module.css";

const OUTSIDE_STATUS: Readonly<Record<OutsideSession["status"], string>> = {
  blocked: "needs you there",
  working: "working",
  idle: "idle",
};

interface MapActionsProps {
  cornerRef: RefObject<HTMLDivElement>;
  town: TownModel;
  onNewAgent: () => void;
  onProjects: () => void;
  onJoinIslands: () => void;
  /** What stands below the buttons. */
  children?: ReactNode;
}

export function MapActions({
  cornerRef,
  town,
  onNewAgent,
  onProjects,
  onJoinIslands,
  children,
}: MapActionsProps): JSX.Element {
  const { open, buildings, isLoading, problem, isOutsideKnown, links, unpushed } = town;
  const toPush = open ? (unpushed[open.project] ?? 0) : 0;
  const suggestions = links.suggested.length;
  return (
    <div className={styles.corner} ref={cornerRef}>
      <h2 title={open?.project}>{open?.label ?? "The whole sea"}</h2>
      <div className={styles.actions}>
        {open ? (
          <>
            <button onClick={town.leave}>Whole sea</button>
            <button onClick={onNewAgent}>New agent here</button>
            {isEmpty(open) && (
              <button
                title="Takes this island off the map. Your files stay as they are."
                onClick={() => town.hide(open.project)}
              >
                Hide island
              </button>
            )}
          </>
        ) : (
          <button onClick={onProjects}>Projects</button>
        )}
        {buildings.length > 1 && (
          <button onClick={onJoinIslands}>
            Join islands{suggestions > 0 && ` (${suggestions} suggested)`}
          </button>
        )}
      </div>
      {children}
      {toPush > 0 && (
        <p>
          {toPush} {toPush === 1 ? "commit" : "commits"} to push
        </p>
      )}
      {open && open.outside.length > 0 && (
        <p>
          Also here, outside Promptopolis:{" "}
          {open.outside.map((s) => `${s.name} (${OUTSIDE_STATUS[s.status]})`).join(", ")}
        </p>
      )}
      {buildings.length === 0 && (
        <p>
          {isLoading ? "Looking for your projects…" : "No islands yet. Add a project to start."}
        </p>
      )}
      {problem && <p role="alert">{problem}</p>}
      {!isOutsideKnown && <p>Sessions outside Promptopolis can&apos;t be shown right now.</p>}
    </div>
  );
}
