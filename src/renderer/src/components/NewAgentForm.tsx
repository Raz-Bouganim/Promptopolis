import type { TownPlace } from "../../../core/town.ts";
import type { NewAgent } from "../hooks/use-new-agent.ts";
import { BoxForm } from "./BoxForm.tsx";
import { ClassGuide } from "./ClassGuide.tsx";
import { ClassSelect } from "./ClassSelect.tsx";
import { MemberSelect } from "./MemberSelect.tsx";
import { WorkplaceSelect } from "./WorkplaceSelect.tsx";
import { submitOnEnter } from "./MessageForm.tsx";
import { ProjectSelect } from "./ProjectSelect.tsx";
import styles from "./NewAgentForm.module.css";

interface NewAgentFormProps {
  newAgent: NewAgent;
  /** Projects with an island. */
  projects: readonly TownPlace[];
  /** Known projects without one. */
  elsewhere: readonly TownPlace[];
  /** What the agent will be told about the user; `""` for nothing. */
  role: string;
  onClose: () => void;
}

export function NewAgentForm({
  newAgent,
  projects,
  elsewhere,
  role,
  onClose,
}: NewAgentFormProps): JSX.Element {
  const n = newAgent;
  return (
    <BoxForm
      title="New task"
      action={n.isStarting ? "Starting…" : "Start"}
      isBusy={n.isStarting}
      problem={n.problem}
      onSubmit={() => void n.start()}
      onClose={onClose}
    >
      <div className={styles.fields}>
        <label>
          Project
          <ProjectSelect
            folder={n.folder}
            projects={projects}
            elsewhere={elsewhere}
            onChoose={n.setFolder}
            onPickFolder={() => void n.pickFolder()}
          />
        </label>
        <label>
          Who
          <MemberSelect
            members={n.roster.members}
            chosen={n.member?.name ?? null}
            onChoose={n.setMember}
          />
        </label>
        <label>
          Name
          <input
            value={n.name}
            placeholder={n.suggestion}
            onChange={(e) => n.setName(e.target.value)}
          />
        </label>
        <label title={n.member ? "Its agent file says so." : undefined}>
          Class
          <ClassSelect
            value={n.agentClass}
            isDisabled={n.member !== null}
            onChoose={n.setAgentClass}
          />
        </label>
        <WorkplaceSelect workplace={n.workplace} />
      </div>
      {n.member && (
        <p className={styles.note} title={n.member.description}>
          {n.member.description}
        </p>
      )}
      <ClassGuide agentClass={n.agentClass} {...(n.member && { limits: n.member.limits })} />
      <label>
        Task
        <textarea
          rows={3}
          autoFocus={n.folder !== ""}
          value={n.task}
          placeholder="What should it do?"
          onChange={(e) => n.setTask(e.target.value)}
          onKeyDown={submitOnEnter}
        />
      </label>
      {role && (
        <p className={styles.note} title={role}>
          It also knows your role: {role}
        </p>
      )}
    </BoxForm>
  );
}
