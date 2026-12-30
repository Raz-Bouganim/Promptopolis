import type { TownPlace } from "../../../core/town.ts";
import type { Trust, TrustChoices } from "../../../core/trust.ts";
import type { NewAgent } from "../hooks/use-new-agent.ts";
import { useSessionChoices } from "../hooks/use-session-choices.ts";
import { BoxForm } from "./BoxForm.tsx";
import { ClassGuide } from "./ClassGuide.tsx";
import { ClassSelect } from "./ClassSelect.tsx";
import { MemberSelect } from "./MemberSelect.tsx";
import { WorkplaceSelect } from "./WorkplaceSelect.tsx";
import { MessageField } from "./message/MessageField.tsx";
import { ModelSelect } from "./message/ModelSelect.tsx";
import { ProjectSelect } from "./ProjectSelect.tsx";
import { OwnSettingsNote } from "./OwnSettingsNote.tsx";
import { TrustSelect } from "./TrustSelect.tsx";
import styles from "./NewAgentForm.module.css";

interface NewAgentFormProps {
  newAgent: NewAgent;
  /** Projects with an island. */
  projects: readonly TownPlace[];
  /** Known projects without one. */
  elsewhere: readonly TownPlace[];
  /** What the agent will be told about the user; `""` for nothing. */
  role: string;
  trust: TrustChoices;
  /** For every agent in the project, not only this one. */
  onTrust: (project: string, trust: Trust) => void;
  onTrustSettings: (project: string) => void;
  onClose: () => void;
}

export function NewAgentForm({
  newAgent,
  projects,
  elsewhere,
  role,
  trust,
  onTrust,
  onTrustSettings,
  onClose,
}: NewAgentFormProps): JSX.Element {
  const n = newAgent;
  const choices = useSessionChoices(n.folder, { isTrusted: n.ownSettings.isTrusted });
  const { onlyFolderBecause, wantsCopy } = n.workplace;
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
          Role
          <ClassSelect
            value={n.agentClass}
            isDisabled={n.member !== null}
            onChoose={n.setAgentClass}
          />
        </label>
        <label title="For every agent in this project. Pushing, publishing and deploying always ask you.">
          Permissions in this project
          <TrustSelect
            value={trust[n.project]}
            isDisabled={n.project === ""}
            onChoose={(chosen) => onTrust(n.project, chosen)}
          />
        </label>
        <WorkplaceSelect workplace={n.workplace} />
      </div>
      <OwnSettingsNote settings={n.ownSettings} onTrust={() => onTrustSettings(n.project)} />
      {n.member && (
        <p className={styles.note} title={n.member.description}>
          {n.member.description}
        </p>
      )}
      <ClassGuide agentClass={n.agentClass} {...(n.member && { limits: n.member.limits })} />
      <div className={styles.task}>
        <span aria-hidden>Task</span>
        <MessageField
          label="Task"
          placeholder="What should it do?"
          rows={3}
          autoFocus={n.folder !== ""}
          draft={n.task}
          onChange={n.changeTask}
          files={{ folder: n.folder, onlyCommitted: wantsCopy && onlyFolderBecause === null }}
          choices={choices}
        >
          <ModelSelect
            choices={choices}
            chosen={n.task.model}
            current={null}
            usual={n.member?.model ? `Its own (${n.member.model})` : "Your usual model"}
            onChoose={(model) => n.changeTask((d) => ({ ...d, model }))}
          />
        </MessageField>
      </div>
      {role && (
        <p className={styles.note} title={role}>
          It also knows your role: {role}
        </p>
      )}
    </BoxForm>
  );
}
