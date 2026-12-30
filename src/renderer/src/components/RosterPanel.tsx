import { atWork, type RosterMember } from "../../../core/roster.ts";
import type { TownPlace } from "../../../core/town.ts";
import type { AgentState } from "../../../core/world.ts";
import type { Roster } from "../hooks/use-roster.ts";
import { AgentFace } from "./AgentFace.tsx";
import styles from "./RosterPanel.module.css";

interface RosterPanelProps {
  roster: Roster;
  agents: readonly AgentState[];
  /** The project the roster was read for, or `null` for none. */
  project: Pick<TownPlace, "project" | "label"> | null;
  /** The project may have agents, but isn't trusted yet. */
  areAgentsLeftOut: boolean;
  onStart: (member: RosterMember) => void;
  onTalk: (agentId: string) => void;
  onAdd: () => void;
}

export function RosterPanel({
  roster,
  agents,
  project,
  areAgentsLeftOut,
  onStart,
  onTalk,
  onAdd,
}: RosterPanelProps): JSX.Element {
  const row = (member: RosterMember): JSX.Element => {
    const agent = atWork(member, agents, project?.project ?? null);
    return (
      <li key={member.name} className={styles.member}>
        <AgentFace
          agent={{
            id: member.name,
            rosterName: member.name,
            agentClass: member.agentClass,
            parentAgentId: null,
          }}
        />
        <div>
          <h4 className={styles.name}>
            {member.name}{" "}
            <small>
              {member.agentClass}
              {member.model && `, ${member.model}`}
            </small>
          </h4>
          <p title={`${member.description}\n\n${member.file}`}>{member.description}</p>
        </div>
        {agent ? (
          <button aria-label={`Talk to ${member.name}`} onClick={() => onTalk(agent.id)}>
            Talk
          </button>
        ) : (
          <button aria-label={`Start ${member.name}`} onClick={() => onStart(member)}>
            Start
          </button>
        )}
      </li>
    );
  };
  const yours = roster.members.filter((m) => m.scope === "yours");
  const hired = roster.members.filter((m) => m.scope === "project");
  return (
    <>
      <button className="primary" onClick={onAdd}>
        Add an agent
      </button>
      {roster.problem && (
        <p role="alert" className={styles.problem}>
          {roster.problem}
        </p>
      )}
      <section className={styles.section}>
        <h3>Yours</h3>
        <p>{yours.length > 0 ? "They work in every project." : "Nobody yet."}</p>
        <ul>{yours.map(row)}</ul>
      </section>
      <section className={styles.section}>
        <h3>{project ? project.label : "In a project"}</h3>
        <p>
          {!project
            ? "Open an island to see the agents saved there."
            : hired.length > 0
              ? "They work only here, and are shared with the project’s team."
              : areAgentsLeftOut
                ? "Agents saved here show once you trust this project, under New task."
                : "Nobody yet."}
        </p>
        <ul>{hired.map(row)}</ul>
      </section>
    </>
  );
}
