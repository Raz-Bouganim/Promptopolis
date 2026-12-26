import type { TownPlace } from "../../../core/town.ts";
import { knownClasses, policyForClass } from "../../../core/agent-class/registry.ts";
import type { NewAgent } from "../hooks/use-new-agent.ts";
import { ClassGuide } from "./ClassGuide.tsx";
import { submitOnEnter } from "./MessageForm.tsx";
import styles from "./NewAgentForm.module.css";

interface NewAgentFormProps {
  newAgent: NewAgent;
  /** Offered as folders to work in. */
  projects: readonly Pick<TownPlace, "project" | "label">[];
  onClose: () => void;
}

export function NewAgentForm({ newAgent, projects, onClose }: NewAgentFormProps): JSX.Element {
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
          Project folder
          <input
            list="project-folders"
            value={n.folder}
            placeholder="/path/to/your/project"
            onChange={(e) => n.setFolder(e.target.value)}
          />
          <datalist id="project-folders">
            {projects.map(({ project, label }) => (
              <option key={project} value={project}>
                {label}
              </option>
            ))}
          </datalist>
        </label>
      </div>
      <ClassGuide agentClass={n.agentClass} />
      <label>
        Task
        <textarea
          rows={3}
          autoFocus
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
