// The crew: everyone at work, whoever needs you first, beside the map.

import type { ReactNode } from "react";
import { byRank, crewList, crewSummary } from "../../../core/crew.ts";
import { agentActivity } from "../../../core/text/agent-activity.ts";
import type { OutsideSession } from "../../../core/town.ts";
import type { AgentState } from "../../../core/world.ts";
import { cx } from "../cx.ts";
import { AgentFace } from "./AgentFace.tsx";
import styles from "./Crew.module.css";
import { StatusDot } from "./StatusDot.tsx";

interface CrewProps {
  agents: readonly AgentState[];
  /** Sessions Promptopolis only watches. */
  outside: readonly OutsideSession[];
  selectedId: string | null;
  labelOf: (project: string) => string;
  onSelect: (agentId: string) => void;
  onEnter: (project: string) => void;
  onNewAgent: () => void;
  /** The user's own row, on top. */
  you: ReactNode;
  /** What stands at the bottom. */
  children: ReactNode;
}

export function Crew({
  agents,
  outside,
  selectedId,
  labelOf,
  onSelect,
  onEnter,
  onNewAgent,
  you,
  children,
}: CrewProps): JSX.Element {
  const { present, gone } = crewList(agents);
  const homeOf = ({ project, parentAgentId }: AgentState): string => {
    const parent = agents.find((a) => a.id === parentAgentId);
    return parent ? `helps ${parent.name}` : labelOf(project);
  };
  const row = (agent: AgentState): JSX.Element => (
    <AgentRow
      key={agent.id}
      agent={agent}
      home={homeOf(agent)}
      isSelected={agent.id === selectedId}
      onSelect={() => onSelect(agent.id)}
    />
  );
  return (
    <nav className={styles.crew} aria-label="Agents">
      <h1>Promptopolis</h1>
      <p className={styles.summary}>{crewSummary(agents, outside) ?? "Nobody is working yet"}</p>
      {you}
      <button className={cx("primary", styles.start)} onClick={onNewAgent}>
        New agent
      </button>
      <div className={styles.rows}>
        <ul>{present.map(row)}</ul>
        {outside.length > 0 && (
          <section>
            <h2>Outside Promptopolis</h2>
            <ul>
              {[...outside].sort(byRank).map((session) => (
                <OutsideRow
                  key={session.id}
                  session={session}
                  home={labelOf(session.project)}
                  onEnter={() => onEnter(session.project)}
                />
              ))}
            </ul>
          </section>
        )}
        {gone.length > 0 && (
          <details>
            <summary>{gone.length} ended</summary>
            <ul>{gone.map(row)}</ul>
          </details>
        )}
      </div>
      <div className={styles.foot}>{children}</div>
    </nav>
  );
}

interface AgentRowProps {
  agent: AgentState;
  home: string;
  isSelected: boolean;
  onSelect: () => void;
}

function AgentRow({ agent, home, isSelected, onSelect }: AgentRowProps): JSX.Element {
  const needsYou = agent.status === "blocked";
  const hasFailed = agent.status === "erroring";
  return (
    <li>
      <button
        className={cx(styles.row, needsYou && styles.needsYou, hasFailed && styles.failed)}
        aria-pressed={isSelected}
        onClick={onSelect}
      >
        <span className={styles.face}>
          <AgentFace agent={agent} />
          {(needsYou || hasFailed) && (
            <span className={styles.mark} aria-hidden>
              {needsYou ? "!" : "×"}
            </span>
          )}
        </span>
        <RowText name={agent.name} home={home} activity={agentActivity(agent)} />
      </button>
    </li>
  );
}

interface OutsideRowProps {
  session: OutsideSession;
  home: string;
  onEnter: () => void;
}

/** You answer these where they run, so clicking one only takes you to its island. */
function OutsideRow({ session, home, onEnter }: OutsideRowProps): JSX.Element {
  const { name, status, waitingFor } = session;
  const activity =
    status === "blocked" ? `Needs you there${waitingFor ? `: ${waitingFor}` : ""}` : status;
  return (
    <li>
      <button className={cx(styles.row, status === "blocked" && styles.failed)} onClick={onEnter}>
        <span className={styles.face}>
          <StatusDot status={status} hollow />
        </span>
        <RowText name={name} home={home} activity={activity} />
      </button>
    </li>
  );
}

interface RowTextProps {
  name: string;
  home: string;
  activity: string;
}

function RowText({ name, home, activity }: RowTextProps): JSX.Element {
  return (
    <span className={styles.text}>
      <span className={styles.name}>
        <span title={name}>{name}</span> <small>{home}</small>
      </span>
      <span className={styles.activity} title={activity}>
        {activity}
      </span>
    </span>
  );
}
