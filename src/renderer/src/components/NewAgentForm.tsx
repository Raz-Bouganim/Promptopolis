import type { TownPlace } from "../../../core/town.ts";
import { knownClasses, policyForClass } from "../../../core/agent-class/registry.ts";
import type { NewAgent } from "../hooks/use-new-agent.ts";
import { ClassGuide } from "./ClassGuide.tsx";
import { submitOnEnter } from "./MessageForm.tsx";
import { ProjectSelect } from "./ProjectSelect.tsx";
import styles from "./NewAgentForm.module.css";

interface NewAgentFormProps {
  newAgent: NewAgent;
  /** Projects with an island. */
  projects: readonly TownPlace[];
  /** Known projects without one. */
  elsewhere: readonly TownPlace[];
  onClose: () => void;
}

export function NewAgentForm({
  newAgent,
  projects,
  elsewhere,
  onClose,
}: NewAgentFormProps): JSX.Element {
  const n = newAgent;
  return (
    <form
      className={styles.form}
      aria-label="New agent"
      onSubmit={(e) => {
        e.preventDefault();
        void n.start();
      }}
    >
      <header>
        <h2>New agent</h2>
        <button type="button" className="quiet" aria-label="Close" onClick={onClose}>
          ✕
        </button>
      </header>
      <div className={styles.fields}>
        <label>
          Name
          <input
            value={n.name}
            placeholder={n.suggestion}
            onChange={(e) => n.setName(e.target.value)}
          />
        </label>
        <label>
          Class
          <select value={n.agentClass} onChange={(e) => n.setAgentClass(e.target.value)}>
            {knownClasses().map((name) => (
              <option key={name} value={name}>
                {name}: {policyForClass(name)?.purpose}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.wide}>
          Project
          <ProjectSelect
            folder={n.folder}
            projects={projects}
            elsewhere={elsewhere}
            onChoose={n.setFolder}
            onPickFolder={() => void n.pickFolder()}
          />
        </label>
      </div>
      <ClassGuide agentClass={n.agentClass} />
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
      <div className={styles.actions}>
        {n.problem && <p role="alert">{n.problem}</p>}
        <button type="submit" className="primary" disabled={n.isStarting}>
          {n.isStarting ? "Starting…" : "Start"}
        </button>
      </div>
    </form>
  );
}
