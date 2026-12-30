// Verified live, not unit-tested.

import { useCallback, useState } from "react";
import { commandLine, type RunCommand } from "../../../../../core/run-commands.ts";
import type { TerminalInfo } from "../../../../../shared/run-ipc.ts";
import { useRun } from "../../../hooks/use-run.ts";
import { CallList } from "../CallList.tsx";
import type { WorkViewProps } from "../work-view.ts";
import { CommandButtons } from "./CommandButtons.tsx";
import styles from "./RunView.module.css";
import { SitePane } from "./SitePane.tsx";
import { terminalLook, terminalName } from "./terminal-look.ts";
import { TerminalPane } from "./TerminalPane.tsx";
import { TrustQuestion } from "./TrustQuestion.tsx";

const AGENT = "agent";
const SITE = "site";

/** Run and test an agent's work yourself, in the folder it works in. */
export function RunView({ agent, trusted, onTrustProject }: WorkViewProps): JSX.Element {
  const folder = agent.cwd;
  const { project, terminals, site, problem, run, openShell } = useRun(folder, trusted);
  /** A terminal's id, `AGENT` or `SITE`. */
  const [chosen, setChosen] = useState<string | null>(null);
  const terminal = terminals.find((t) => t.id === chosen) ?? terminals.at(-1);
  const shown = chosen === AGENT || chosen === SITE ? chosen : (terminal?.id ?? AGENT);

  const showStarted = (id: string | null): void => {
    if (id !== null) setChosen(id);
  };
  const start = (command: RunCommand): void => void run(command).then(showStarted);
  const showSite = useCallback(
    (url: string): void => {
      setChosen(SITE);
      void window.promptopolis.run.openSite(folder, url);
    },
    [folder],
  );
  const again = ({ command }: TerminalInfo): (() => void) | undefined => {
    const same = project?.commands.find((c) => commandLine(c) === command);
    return same && (() => start(same));
  };

  return (
    <div className={styles.run}>
      {project?.isTrusted && <CommandButtons commands={project.commands} onRun={start} />}
      {project?.isTrusted === false && project.commands.length > 0 && (
        <TrustQuestion onTrust={onTrustProject} />
      )}
      {problem && <p role="alert">{problem}</p>}
      <nav className={styles.tabs} aria-label="Run">
        <button aria-pressed={shown === AGENT} onClick={() => setChosen(AGENT)}>
          Agent&apos;s commands
        </button>
        {terminals.map((t) => (
          <button key={t.id} aria-pressed={shown === t.id} onClick={() => setChosen(t.id)}>
            <span className={terminalLook(t).look} aria-label={terminalLook(t).says} role="img">
              {terminalLook(t).mark}
            </span>{" "}
            {terminalName(t)}
          </button>
        ))}
        <button aria-pressed={shown === SITE} onClick={() => setChosen(SITE)}>
          Website
        </button>
        <button onClick={() => void openShell().then(showStarted)}>+ Terminal</button>
      </nav>
      {shown === AGENT && (
        <CallList
          calls={agent.journal.filter((call) => call.tool === "Bash")}
          hasExited={agent.status === "exited"}
          whenEmpty="The agent hasn't run any commands yet."
        />
      )}
      {shown === SITE && <SitePane folder={folder} site={site} />}
      {terminal?.id === shown && (
        <TerminalPane
          key={terminal.id}
          terminal={terminal}
          hasFocus={chosen === terminal.id}
          onSite={showSite}
          onRunAgain={again(terminal)}
        />
      )}
    </div>
  );
}
