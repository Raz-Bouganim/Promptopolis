// The task list: what every agent works on, on every island, whoever needs you first.

import type { ReactNode } from "react";
import { copyAround, unsavedWork, type Copies } from "../../../core/copies.ts";
import { byRank, crewSummary } from "../../../core/crew.ts";
import type { SeenNeeds } from "../../../core/needs.ts";
import { taskList, taskTitle, type Task } from "../../../core/tasks.ts";
import { agentActivity } from "../../../core/text/agent-activity.ts";
import type { OutsideSession } from "../../../core/town.ts";
import type { AgentState } from "../../../core/world.ts";
import { cx } from "../cx.ts";
import { AgentFace } from "./AgentFace.tsx";
import { StatusDot } from "./StatusDot.tsx";
import styles from "./TaskList.module.css";

interface TaskListProps {
  agents: readonly AgentState[];
  /** The finished work you have looked at. */
  seen: SeenNeeds;
  copies: Copies;
  /** The agents whose work is ready to review. */
  ready: ReadonlySet<string>;
  /** Sessions Promptopolis only watches. */
  outside: readonly OutsideSession[];
  selectedId: string | null;
  labelOf: (project: string) => string;
  onSelect: (agentId: string) => void;
  onEnter: (project: string) => void;
  onNewTask: () => void;
  /** The user's own row, on top. */
  you: ReactNode;
  /** What stands at the bottom. */
  children: ReactNode;
}

export function TaskList({
  agents,
  seen,
  copies,
  ready,
  outside,
  selectedId,
  labelOf,
  onSelect,
  onEnter,
  onNewTask,
  you,
  children,
}: TaskListProps): JSX.Element {
  const { open, ended } = taskList(agents, seen);
  const entry = (task: Task): JSX.Element => (
    <TaskEntry
      key={task.agent.id}
      task={task}
      home={labelOf(task.agent.project)}
      leftBehind={leftBehindBy(task.agent, copies)}
      isReady={ready.has(task.agent.id)}
      selectedId={selectedId}
      onSelect={onSelect}
    />
  );
  return (
    <nav className={styles.tasks} aria-label="Tasks">
      <h1>Promptopolis</h1>
      <p className={styles.summary}>{crewSummary(agents, outside) ?? "Nobody is working yet"}</p>
      {you}
      <button className={cx("primary", styles.start)} onClick={onNewTask}>
        New task
      </button>
      <div className={styles.rows}>
        <ul>{open.map(entry)}</ul>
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
        {ended.length > 0 && (
          <details>
            <summary>{ended.length} ended</summary>
            <ul>{ended.map(entry)}</ul>
          </details>
        )}
      </div>
      <div className={styles.foot}>{children}</div>
    </nav>
  );
}

/** What an ended task still has only in its copy, or `null`. */
function leftBehindBy({ status, cwd }: AgentState, copies: Copies): string | null {
  const copy = status === "exited" && copies[copyAround(cwd) ?? ""];
  return copy ? unsavedWork(copy) : null;
}

interface TaskEntryProps {
  task: Task;
  home: string;
  leftBehind: string | null;
  isReady: boolean;
  selectedId: string | null;
  onSelect: (agentId: string) => void;
}

function TaskEntry({
  task,
  home,
  leftBehind,
  isReady,
  selectedId,
  onSelect,
}: TaskEntryProps): JSX.Element {
  const { agent, helpers } = task;
  const activity = isReady ? "Done, ready for your review" : agentActivity(agent);
  return (
    <li>
      <AgentRow
        agent={agent}
        title={taskTitle(agent)}
        home={`${agent.name}, ${home}`}
        activity={leftBehind ? `Ended. Its copy holds ${leftBehind}` : activity}
        isSelected={agent.id === selectedId}
        onSelect={() => onSelect(agent.id)}
      />
      {helpers.length > 0 && (
        <ul className={styles.helpers} aria-label={`Helping ${agent.name}`}>
          {helpers.map((helper) => (
            <li key={helper.id}>
              <AgentRow
                agent={helper}
                title={helper.name}
                home={`helps ${agent.name}`}
                activity={agentActivity(helper)}
                isSelected={helper.id === selectedId}
                onSelect={() => onSelect(helper.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

interface AgentRowProps extends RowTextProps {
  agent: AgentState;
  isSelected: boolean;
  onSelect: () => void;
}

function AgentRow({ agent, isSelected, onSelect, ...text }: AgentRowProps): JSX.Element {
  const needsYou = agent.status === "blocked";
  const hasFailed = agent.status === "erroring";
  return (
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
      <RowText {...text} />
    </button>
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
        <RowText title={name} home={home} activity={activity} />
      </button>
    </li>
  );
}

interface RowTextProps {
  title: string;
  /** Who works on it, and where. */
  home: string;
  activity: string;
}

function RowText({ title, home, activity }: RowTextProps): JSX.Element {
  return (
    <span className={styles.text}>
      <span className={styles.title} title={title}>
        {title}
      </span>
      <small className={styles.home} title={home}>
        {home}
      </small>
      <span className={styles.activity} title={activity}>
        {activity}
      </span>
    </span>
  );
}
