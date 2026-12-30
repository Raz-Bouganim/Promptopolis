import { useState } from "react";
import {
  commandLine,
  type CommandRole,
  type RunCommand,
} from "../../../../../core/run-commands.ts";
import styles from "./CommandButtons.module.css";

const LABELS: Readonly<Partial<Record<CommandRole, string>>> = { run: "Run", test: "Test" };

interface CommandButtonsProps {
  commands: readonly RunCommand[];
  onRun: (command: RunCommand) => void;
}

/** What the project can run. Each button says what it sets off, because an agent can change that. */
export function CommandButtons({ commands, onRun }: CommandButtonsProps): JSX.Element {
  const [chosen, setChosen] = useState("");
  const main = [commands.find((c) => c.role === "run"), commands.find((c) => c.role === "test")];
  const others = commands.filter((c) => !main.includes(c));
  const other = others.find((c) => commandLine(c) === chosen);
  return (
    <div className={styles.commands}>
      {main.map((command) => command && <Runnable key={command.role} {...{ command, onRun }} />)}
      {others.length > 0 && (
        <select
          aria-label="Other commands"
          value={other ? chosen : ""}
          onChange={(e) => setChosen(e.target.value)}
        >
          <option value="">Other commands</option>
          {others.map((c) => (
            <option key={commandLine(c)}>{commandLine(c)}</option>
          ))}
        </select>
      )}
      {other && <Runnable command={other} onRun={onRun} />}
    </div>
  );
}

function Runnable({
  command,
  onRun,
}: {
  command: RunCommand;
  onRun: (command: RunCommand) => void;
}): JSX.Element {
  const line = commandLine(command);
  return (
    <div className={styles.runnable}>
      <button className="primary" aria-label={`Run ${line}`} onClick={() => onRun(command)}>
        {LABELS[command.role] ?? "Run"}
      </button>
      <div>
        <code>{line}</code>
        {command.script !== null && <code>{command.script}</code>}
      </div>
    </div>
  );
}
