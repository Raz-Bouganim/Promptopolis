// Verified live, not unit-tested.

import "@xterm/xterm/css/xterm.css";
import { useRef } from "react";
import { siteLabel } from "../../../../../core/local-sites.ts";
import type { TerminalInfo } from "../../../../../shared/run-ipc.ts";
import { useTerminal } from "../../../hooks/use-terminal.ts";
import { terminalLook, terminalName } from "./terminal-look.ts";
import styles from "./TerminalPane.module.css";

interface TerminalPaneProps {
  terminal: TerminalInfo;
  hasFocus: boolean;
  /** The same function on every render. */
  onSite: (url: string) => void;
  /** Left out when it can't run again. */
  onRunAgain: (() => void) | undefined;
}

export function TerminalPane({
  terminal,
  hasFocus,
  onSite,
  onRunAgain,
}: TerminalPaneProps): JSX.Element {
  const { id, command, ending, sites } = terminal;
  const ref = useRef<HTMLDivElement>(null);
  useTerminal(ref, { id, hasFocus, onSite });
  const { look, says } = terminalLook(terminal);
  return (
    <section className={styles.pane} aria-label={terminalName(terminal)}>
      <div className={styles.bar}>
        <span className={look} role="status">
          {says}
        </span>
        {sites.map((url) => (
          <button key={url} className="primary" onClick={() => onSite(url)}>
            Show {siteLabel(url)}
          </button>
        ))}
        {command !== null && ending === null && (
          <button onClick={() => window.promptopolis.run.stopTerminal(id)}>Stop</button>
        )}
        {ending !== null && onRunAgain && <button onClick={onRunAgain}>Run again</button>}
        {(command === null || ending !== null) && (
          <button
            title={ending === null ? "Also stops what runs in it" : undefined}
            onClick={() => window.promptopolis.run.closeTerminal(id)}
          >
            Close
          </button>
        )}
      </div>
      <div className={styles.screen}>
        <div className={styles.text} ref={ref} />
      </div>
    </section>
  );
}
