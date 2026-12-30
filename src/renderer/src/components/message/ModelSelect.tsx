import { modelFor } from "../../../../core/session-choices.ts";
import type { ChoicesReading } from "../../hooks/use-session-choices.ts";

interface ModelSelectProps {
  choices: ChoicesReading;
  /** `null` = nothing chosen. */
  chosen: string | null;
  /** What the agent has now, or `null` when that isn't known. */
  current: string | null;
  /** What to say when nothing is known or chosen. */
  usual: string;
  onChoose: (model: string | null) => void;
}

/** Which model answers from this message on. */
export function ModelSelect({
  choices,
  chosen,
  current,
  usual,
  onChoose,
}: ModelSelectProps): JSX.Element {
  const models = typeof choices === "string" ? [] : choices.models;
  const now = current === null ? undefined : modelFor(models, current);
  return (
    <select
      aria-label="Model"
      title={
        choices === "failed"
          ? "Claude Code couldn't list its models."
          : (modelFor(models, chosen ?? current ?? "")?.description ?? "Which model answers")
      }
      disabled={models.length === 0}
      value={chosen ?? now?.value ?? ""}
      onChange={(e) => {
        const { value } = e.target;
        onChoose(value === "" || value === now?.value ? null : value);
      }}
    >
      {!now && <option value="">{current ?? usual}</option>}
      {models.map((m) => (
        <option key={m.value} value={m.value} title={m.description}>
          {m.name}
        </option>
      ))}
    </select>
  );
}
