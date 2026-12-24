/**
 * The "World" panel: one row per agent with its class, place, status, turn count
 * and buttons to interrupt its turn or end it. Clicking a row selects that agent (drives the focus panel,
 * the map highlight, follow-up mode). Pure render of world state.
 *
 * Not unit-tested — React render; verified live via the stub (PROGRESS.md).
 */

import { type CSSProperties } from "react";
import { agentColor } from "../../../core/text/agent-color.ts";
import { canInterrupt } from "../../../core/selectors.ts";
import { PLACE_NAMES } from "../../../core/text/place-names.ts";
import { toolLabel } from "../../../core/text/tool-labels.ts";
import type { AgentState } from "../../../core/world.ts";
import { cx } from "../cx.ts";
import { AgentDot } from "./AgentDot.tsx";
import styles from "./AgentList.module.css";

interface AgentListProps {
  agents: readonly AgentState[];
  maxSeqSeen: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function AgentList({
  agents,
  maxSeqSeen,
  selectedId,
  onSelect,
}: AgentListProps): JSX.Element {
  return (
    <div className="panel">
      <h2>
        World — {agents.length} agents · seq {maxSeqSeen}
      </h2>
      {agents.map((a) => (
        <div
          className={cx(styles.agent, a.id === selectedId && styles.selected)}
          key={a.id}
          onClick={() => onSelect(a.id)}
          style={{ "--agent-color": agentColor(a.id) } as CSSProperties}
        >
          <AgentDot agentId={a.id} /> <strong className={styles.name}>{a.name}</strong>{" "}
          <span>({a.agentClass})</span>
          {" — "}
          {a.status !== "exited" && (
            <>
              <span className="room">{PLACE_NAMES[a.location]}</span>
              {" · "}
            </>
          )}
          <span className={`status-${a.status}`}>{a.status}</span>
          {a.promptCount > 1 && <span> · {a.promptCount} turns</span>}
          {canInterrupt(a) && (
            <button
              className={styles.turnBtn}
              title="End this turn and keep the session"
              onClick={(e) => {
                e.stopPropagation();
                window.promptopolis.interruptAgent(a.id);
              }}
            >
              interrupt
            </button>
          )}
          {a.status !== "exited" && a.parentAgentId === null && (
            <button
              className={styles.turnBtn}
              title="End the whole session"
              onClick={(e) => {
                e.stopPropagation();
                window.promptopolis.stopAgent(a.id);
              }}
            >
              end
            </button>
          )}
          {a.activeTools.length > 0 && (
            <div>tools: {a.activeTools.map((t) => toolLabel(t.tool)).join(", ")}</div>
          )}
          {a.thought && <div>💭 {a.thought}</div>}
          {a.status === "waiting" && <div>… turn done, background work still running</div>}
          {a.status === "idle" && <div>✓ idle — send a follow-up turn</div>}
          {a.pendingPermissions[0] && (
            <div>⏸ awaiting: {toolLabel(a.pendingPermissions[0].tool)}</div>
          )}
          {a.turnError && <div>✕ turn failed: {a.turnError}</div>}
          {a.exitReason && <div>ended: {a.exitReason}</div>}
        </div>
      ))}
      {agents.length === 0 && <p>No agents yet. Spawn one above.</p>}
    </div>
  );
}
