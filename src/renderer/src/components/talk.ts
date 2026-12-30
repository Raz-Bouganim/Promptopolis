import type { Trust } from "../../../core/trust.ts";
import type { AgentState } from "../../../core/world.ts";
import type { PermissionAskEnvelope } from "../../../shared/ipc.ts";
import type { Asks } from "../hooks/use-asks.ts";
import type { CopiesModel } from "../hooks/use-copies.ts";
import type { Messages } from "../hooks/use-messages.ts";

/** The agent you are talking to, and all it takes to answer it. */
export interface Talk {
  readonly agent: AgentState;
  /** The project's name on the map. */
  readonly home: string;
  /** What the user chose for its project. */
  readonly trust: Trust;
  /** What it is stopped on, oldest first. */
  readonly asks: readonly PermissionAskEnvelope[];
  readonly onAnswer: Asks["answer"];
  readonly messages: Messages;
  readonly copies: CopiesModel;
  /** Projects the user trusts here. */
  readonly trusted: readonly string[];
  /** Trusts the agent's project. */
  readonly onTrustProject: () => void;
  /** `null` when it is in the roster already. */
  readonly onSaveToRoster: (() => void) | null;
}
