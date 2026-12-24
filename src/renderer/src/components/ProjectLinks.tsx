// Not unit-tested — React render; verified live.

import type { FoundLink, ProjectPair, TownLinks } from "../../../core/links.ts";
import styles from "./ProjectLinks.module.css";

/** More would bury the town under questions; the next ones follow as these are answered. */
const SUGGESTIONS_SHOWN = 3;

const REASON: Readonly<Record<FoundLink["reason"], string>> = {
  uses: "uses",
  inside: "is inside",
};

interface ProjectLinksProps {
  links: TownLinks;
  /** A project's name in the town. */
  labelOf: (project: string) => string;
  onJoin: (a: string, b: string) => void;
  onSeparate: (a: string, b: string) => void;
}

export function ProjectLinks({
  links,
  labelOf,
  onJoin,
  onSeparate,
}: ProjectLinksProps): JSX.Element {
  const { suggested, joined, apart } = links;
  const pairName = ([a, b]: ProjectPair): string => `${labelOf(a)} and ${labelOf(b)}`;
  return (
    <>
      {suggested.length > 0 && (
        <ul className={styles.links} aria-label="Suggested links">
          {suggested.slice(0, SUGGESTIONS_SHOWN).map(({ from, to, reason }) => (
            <li key={`${from}\n${to}`}>
              <span>
                <strong>{labelOf(from)}</strong> {REASON[reason]} <strong>{labelOf(to)}</strong>.
                Join them?
              </span>
              <button onClick={() => onJoin(from, to)}>join</button>
              <button onClick={() => onSeparate(from, to)}>not related</button>
            </li>
          ))}
        </ul>
      )}
      {joined.length + apart.length > 0 && (
        <details className={styles.answered}>
          <summary>
            {joined.length} joined, {apart.length} not related
          </summary>
          <ul className={styles.links}>
            {joined.map((pair) => (
              <li key={pair.join("\n")}>
                <span>{pairName(pair)} are joined.</span>
                <button onClick={() => onSeparate(...pair)}>separate</button>
              </li>
            ))}
            {apart.map((pair) => (
              <li key={pair.join("\n")}>
                <span>{pairName(pair)} aren&apos;t related.</span>
                <button onClick={() => onJoin(...pair)}>join</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
