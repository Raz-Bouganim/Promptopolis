import { useState } from "react";
import { policyForClass } from "../../../core/agent-class/registry.ts";
import { limitsToSave, type RosterDraft } from "../../../core/roster.ts";
import type { TownPlace } from "../../../core/town.ts";
import type { Roster } from "../hooks/use-roster.ts";
import { BoxForm } from "./BoxForm.tsx";
import { ClassGuide } from "./ClassGuide.tsx";
import { ClassSelect } from "./ClassSelect.tsx";
import styles from "./SaveAgentForm.module.css";

interface SaveAgentFormProps {
  /** Who to start from. */
  start: Pick<RosterDraft, "name" | "agentClass">;
  /** Where it could be saved besides the user's own roster. */
  project: Pick<TownPlace, "project" | "label"> | null;
  onSave: Roster["save"];
  onSaved: () => void;
  onClose: () => void;
}

export function SaveAgentForm({
  start,
  project,
  onSave,
  onSaved,
  onClose,
}: SaveAgentFormProps): JSX.Element {
  const [draft, setDraft] = useState<RosterDraft>({
    ...start,
    description: "",
    instructions: "",
    scope: "yours",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const change = (changes: Partial<RosterDraft>): void => setDraft({ ...draft, ...changes });

  const save = async (): Promise<void> => {
    setIsSaving(true);
    const result = await onSave(draft, project?.project ?? null);
    setIsSaving(false);
    if (result.ok) onSaved();
    else setProblem(result.reason);
  };

  return (
    <BoxForm
      title="Add to your roster"
      action={isSaving ? "Saving…" : "Save"}
      isBusy={isSaving}
      problem={problem}
      onSubmit={() => void save()}
      onClose={onClose}
    >
      <div className={styles.fields}>
        <label>
          Name
          <input
            autoFocus={start.name === ""}
            value={draft.name}
            onChange={(e) => change({ name: e.target.value })}
          />
        </label>
        <label>
          Class
          <ClassSelect value={draft.agentClass} onChoose={(agentClass) => change({ agentClass })} />
        </label>
        <label>
          What it is for
          <input
            autoFocus={start.name !== ""}
            value={draft.description}
            placeholder="Reviews pull requests before they are merged"
            onChange={(e) => change({ description: e.target.value })}
          />
        </label>
        <label>
          Works in
          <select
            value={draft.scope}
            onChange={(e) => change({ scope: e.target.value === "project" ? "project" : "yours" })}
          >
            <option value="yours">Every project, only for you</option>
            {project && <option value="project">{project.label}, shared with its team</option>}
          </select>
        </label>
      </div>
      <label>
        Instructions (optional)
        <textarea
          rows={2}
          value={draft.instructions}
          placeholder="How it should work. These replace Claude Code's usual instructions."
          onChange={(e) => change({ instructions: e.target.value })}
        />
      </label>
      <ClassGuide agentClass={draft.agentClass} limits={limitsToSave(draft.agentClass)} />
      <p className={styles.note}>
        Saved as a Claude Code agent file, so it works in your terminal too.
        {policyForClass(draft.agentClass)?.bash &&
          " There it can run any command; only Promptopolis holds it to its class."}
      </p>
    </BoxForm>
  );
}
