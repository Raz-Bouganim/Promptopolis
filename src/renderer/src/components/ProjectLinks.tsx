// Not unit-tested — React render; verified live.

import {
  LINK_REASONS,
  SUGGESTIONS_SHOWN,
  type ProjectPair,
  type TownLinks,
} from "../../../core/links.ts";
import type { TownPlace } from "../../../core/town.ts";
import { JoinForm } from "./JoinForm.tsx";
import styles from "./ProjectLinks.module.css";

interface ProjectLinksProps {
  links: TownLinks;
  /** Projects with an island. */
  projects: readonly TownPlace[];
  /** The project whose island you are on, or `null` for the whole sea. */
  open: string | null;
  /** A project's name in the town. */
  labelOf: (project: string) => string;
  onJoin: (a: string, b: string) => void;
  onSeparate: (a: string, b: string) => void;
}

export function ProjectLinks({
  links,
  projects,
  open,
  labelOf,
  onJoin,
  onSeparate,
}: ProjectLinksProps): JSX.Element {
  const { suggested, joined, apart } = links;
  const pairName = ([a, b]: ProjectPair): string => `${labelOf(a)} and ${labelOf(b)}`;
  return (
    <>
      <p className={styles.note}>
        Join projects that belong together. Neighbors share land, and islands further apart get a
        bridge. No island moves, and your files stay as they are.
      </p>
      <JoinForm
        key={open}
        projects={projects}
        joined={joined}
        start={open}
        labelOf={labelOf}
        onJoin={onJoin}
      />
      {suggested.length > 0 && (
        <>
          <h3 className={styles.title}>Suggested</h3>
          <ul className={styles.links}>
            {suggested.slice(0, SUGGESTIONS_SHOWN).map(({ from, to, reason }) => (
              <li key={`${from}\n${to}`}>
                <span>
                  <strong>{labelOf(from)}</strong> {LINK_REASONS[reason]}{" "}
                  <strong>{labelOf(to)}</strong>. Join them?
                </span>
                <button onClick={() => onJoin(from, to)}>Join</button>
                <button onClick={() => onSeparate(from, to)}>Not related</button>
              </li>
            ))}
          </ul>
        </>
      )}
      {joined.length > 0 && (
        <>
          <h3 className={styles.title}>Joined</h3>
          <ul className={styles.links}>
            {joined.map((pair) => (
              <li key={pair.join("\n")}>
                <span>{pairName(pair)}</span>
                <button onClick={() => onSeparate(...pair)}>Separate</button>
              </li>
            ))}
          </ul>
        </>
      )}
      {apart.length > 0 && (
        <details className={styles.answered}>
          <summary>{apart.length} not related</summary>
          <ul className={styles.links}>
            {apart.map((pair) => (
              <li key={pair.join("\n")}>
                <span>{pairName(pair)} aren&apos;t related.</span>
                <button onClick={() => onJoin(...pair)}>Join</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
