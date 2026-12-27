import type { Trust } from "../../../core/trust.ts";

interface TrustSelectProps {
  /** `undefined` while the user hasn't chosen. */
  value: Trust | undefined;
  /** Read out where no label is shown. */
  name?: string;
  isDisabled?: boolean;
  onChoose: (trust: Trust) => void;
}

export function TrustSelect({ value, name, isDisabled, onChoose }: TrustSelectProps): JSX.Element {
  return (
    <select
      value={value ?? ""}
      aria-label={name}
      disabled={isDisabled}
      onChange={(e) => onChoose(e.target.value === "auto" ? "auto" : "ask")}
    >
      {value === undefined && (
        <option value="" disabled>
          Ask me first (not set yet)
        </option>
      )}
      <option value="ask">Ask me first</option>
      <option value="auto">Auto mode</option>
    </select>
  );
}
