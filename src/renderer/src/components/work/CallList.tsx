// Verified live, not unit-tested.

import { toolLabel } from "../../../../core/text/tool-labels.ts";
import type { JournalEntry } from "../../../../core/world.ts";
import { cx } from "../../cx.ts";
import styles from "./CallList.module.css";

interface CallListProps {
  calls: readonly JournalEntry[];
  /** Then a call without a result will never get one. */
  hasExited: boolean;
  whenEmpty: string;
}

/** Tool calls, grouped by the user's turn they belong to. */
export function CallList({ calls, hasExited, whenEmpty }: CallListProps): JSX.Element {
  if (calls.length === 0) return <p className={styles.empty}>{whenEmpty}</p>;
  const turns = [...new Set(calls.map((call) => call.turn))].sort((a, b) => a - b);
  return (
    <div>
      {turns.map((turn) => (
        <section className={styles.turn} key={turn}>
          <h4>Turn {turn}</h4>
          <ol>
            {calls
              .filter((call) => call.turn === turn)
              .map((call) => (
                <Call key={call.toolCallId} call={call} hasExited={hasExited} />
              ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function Call({ call, hasExited }: { call: JournalEntry; hasExited: boolean }): JSX.Element {
  const { mark, look } = OUTCOMES[outcomeOf(call, hasExited)];
  return (
    <li className={cx(styles.call, styles[call.kind], look)}>
      <span className={styles.mark}>{mark}</span>
      <span>{toolLabel(call.tool)}</span>
      {call.target && <span className={styles.target}>{call.target}</span>}
      {call.summary && <span className={styles.summary}>{call.summary}</span>}
    </li>
  );
}

type Outcome = "running" | "unknown" | "done" | "failed";

const OUTCOMES: Readonly<Record<Outcome, { mark: string; look: string | undefined }>> = {
  running: { mark: "◌", look: styles.running },
  unknown: { mark: "⋯", look: styles.unknown },
  done: { mark: "✓", look: styles.done },
  failed: { mark: "✕", look: styles.failed },
};

function outcomeOf({ ok }: JournalEntry, hasExited: boolean): Outcome {
  if (ok === null) return hasExited ? "unknown" : "running";
  return ok ? "done" : "failed";
}
