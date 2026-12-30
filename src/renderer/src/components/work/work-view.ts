import type { ComponentType } from "react";
import type { AgentState } from "../../../../core/world.ts";
import type { CopiesModel } from "../../hooks/use-copies.ts";

export type WorkViewId = "conversation" | "changes" | "branch" | "run" | "journal";

/** Mounted anew for each agent. */
export interface WorkViewProps {
  agent: AgentState;
  copies: CopiesModel;
  /** Projects the user trusts here. */
  trusted: readonly string[];
  /** Trusts the agent's project. */
  onTrustProject: () => void;
}

export interface WorkView {
  readonly id: WorkViewId;
  readonly label: string;
  readonly View: ComponentType<WorkViewProps>;
}
