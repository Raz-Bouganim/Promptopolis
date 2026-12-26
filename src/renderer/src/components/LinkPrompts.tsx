// The question over each dotted sandbar: do these projects belong together? The map moves it.

import { LINK_REASONS, type FoundLink } from "../../../core/links.ts";
import styles from "./LinkPrompts.module.css";
import { suggestionKey } from "./world-map/links/crossings.ts";

interface LinkPromptsProps {
  suggested: readonly FoundLink[];
  /** A project's name on the map. */
  labelOf: (project: string) => string;
  /** Filled with the element of each `suggestionKey`, for the map to move. */
  elements: Map<string, HTMLElement>;
  onJoin: (a: string, b: string) => void;
  onSeparate: (a: string, b: string) => void;
}

export function LinkPrompts({
  suggested,
  labelOf,
  elements,
  onJoin,
  onSeparate,
}: LinkPromptsProps): JSX.Element {
  return (
    <div className={styles.prompts}>
      {suggested.map(({ from, to, reason }) => {
        const key = suggestionKey(from, to);
        const sentence = `${labelOf(from)} ${LINK_REASONS[reason]} ${labelOf(to)}`;
        return (
          <div
            key={key}
            ref={(element) => {
              if (element) elements.set(key, element);
              else elements.delete(key);
            }}
            className={styles.prompt}
            role="group"
            aria-label={sentence}
          >
            {/* The strip shows which two, and a full sentence would cover the islands. */}
            <span title={sentence}>Join these two?</span>
            <button onClick={() => onJoin(from, to)}>Join</button>
            <button title="They aren't related" onClick={() => onSeparate(from, to)}>
              No
            </button>
          </div>
        );
      })}
    </div>
  );
}
