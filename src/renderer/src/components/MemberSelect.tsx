import type { RosterMember, RosterScope } from "../../../core/roster.ts";

interface MemberSelectProps {
  members: readonly RosterMember[];
  /** `null` = someone new. */
  chosen: string | null;
  onChoose: (name: string | null) => void;
}

const GROUPS: readonly { readonly scope: RosterScope; readonly title: string }[] = [
  { scope: "yours", title: "Yours" },
  { scope: "project", title: "In this project" },
];

export function MemberSelect({ members, chosen, onChoose }: MemberSelectProps): JSX.Element {
  return (
    <select value={chosen ?? ""} onChange={(e) => onChoose(e.target.value || null)}>
      <option value="">Someone new</option>
      {GROUPS.map(({ scope, title }) => {
        const group = members.filter((m) => m.scope === scope);
        if (group.length === 0) return null;
        return (
          <optgroup key={scope} label={title}>
            {group.map(({ name }) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </optgroup>
        );
      })}
    </select>
  );
}
