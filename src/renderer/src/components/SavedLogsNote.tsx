// What ended sessions left on disk, and the way to delete it.

import { useEffect, useState } from "react";
import { NO_SAVED_LOGS, savedLogsNote, type SavedLogs } from "../../../core/saved-logs.ts";
import styles from "./SavedLogsNote.module.css";

export function SavedLogsNote(): JSX.Element {
  const [logs, setLogs] = useState(NO_SAVED_LOGS);
  const [isAsking, setIsAsking] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    void readLogs().then(setLogs);
  }, []);

  const remove = async (): Promise<void> => {
    setIsAsking(false);
    const isDone = await window.promptopolis.deleteEndedLogs().then(
      () => true,
      () => false,
    );
    setHasFailed(!isDone);
    setLogs(await readLogs());
  };

  return (
    <section className={styles.note} aria-label="Saved logs">
      <p>
        Every session is saved on this computer: your messages, the commands and the files agents
        write.
      </p>
      {hasFailed && <p role="alert">Some logs couldn&apos;t be deleted.</p>}
      {logs.sessions === 0 && <p>No logs of ended sessions.</p>}
      {logs.sessions > 0 && !isAsking && (
        <>
          <p>{savedLogsNote(logs)}</p>
          <button onClick={() => setIsAsking(true)}>Delete</button>
        </>
      )}
      {isAsking && (
        <>
          <p>
            This deletes the logs of ended sessions for good. The map forgets their test results.
            Open tasks keep their logs, and Claude Code keeps its own history.
          </p>
          <button onClick={() => void remove()}>Delete logs</button>
          <button className="quiet" onClick={() => setIsAsking(false)}>
            Keep
          </button>
        </>
      )}
    </section>
  );
}

async function readLogs(): Promise<SavedLogs> {
  return (await window.promptopolis?.endedLogs().catch(() => null)) ?? NO_SAVED_LOGS;
}
