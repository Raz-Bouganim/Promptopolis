// What you can do where you are, over the map's top left corner.

import { isEmpty } from "../../../core/town.ts";
import type { TownModel } from "../hooks/use-town.ts";
import styles from "./MapActions.module.css";

interface MapActionsProps {
  town: TownModel;
  onNewAgent: () => void;
  onProjects: () => void;
}

export function MapActions({ town, onNewAgent, onProjects }: MapActionsProps): JSX.Element {
  const { open, buildings, isLoading, problem, isOutsideKnown, links } = town;
  const suggestions = links.suggested.length;
  return (
    <div className={styles.corner}>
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
          <button onClick={onProjects}>
            Projects{suggestions > 0 && ` (${suggestions} to link)`}
          </button>
        )}
      </div>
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
