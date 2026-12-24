import type { OutsideSession } from "../../../core/town.ts";
import { StatusDot } from "./StatusDot.tsx";
import styles from "./OutsideSessions.module.css";

/** What a session outside Promptopolis is doing, in a few words. */
export function outsideActivity({ status, waitingFor }: OutsideSession): string {
  if (status !== "blocked") return status;
  return waitingFor ? `needs you: ${waitingFor}` : "needs you";
}

interface OutsideSessionsProps {
  sessions: readonly OutsideSession[];
}

/** A list, not sprites: Claude Code doesn't say what these are working on, so they have no room. */
export function OutsideSessions({ sessions }: OutsideSessionsProps): JSX.Element | null {
  if (sessions.length === 0) return null;
  return (
    <section className={styles.outside}>
      <h3>Also running here, outside Promptopolis</h3>
      <ul>
        {sessions.map((s) => (
          <li key={s.id}>
            <StatusDot status={s.status} hollow />
            <strong>{s.name}</strong>
            <span className={`status-${s.status}`}>{outsideActivity(s)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
