import { knownClasses, policyForClass } from "../../../core/agent-class/registry.ts";

interface ClassSelectProps {
  value: string;
  isDisabled?: boolean;
  onChoose: (agentClass: string) => void;
}

export function ClassSelect({ value, isDisabled, onChoose }: ClassSelectProps): JSX.Element {
  return (
    <select value={value} disabled={isDisabled} onChange={(e) => onChoose(e.target.value)}>
      {knownClasses().map((name) => (
        <option key={name} value={name}>
          {name}: {policyForClass(name)?.purpose}
        </option>
      ))}
    </select>
  );
}
