import { useMemo } from "react";
import type { AgentState } from "../../../core/world.ts";
import type { YourLook } from "../../../core/you.ts";
import { helper, lookOf, person, yourLook } from "./world-map/art/people.ts";
import styles from "./AgentFace.module.css";
import { PixelPicture } from "./PixelPicture.tsx";

const FACE = { width: 16, height: 14, className: styles.face };

interface AgentFaceProps {
  agent: Pick<AgentState, "id" | "rosterName" | "agentClass" | "parentAgentId">;
}

/** The same head the agent has on the map. */
export function AgentFace({ agent }: AgentFaceProps): JSX.Element {
  const { id, rosterName, agentClass, parentAgentId } = agent;
  const picture = useMemo(() => {
    const look = lookOf({ id, rosterName, agentClass });
    return parentAgentId === null ? person(look, "down", 0) : helper(look);
  }, [id, rosterName, agentClass, parentAgentId]);
  return <PixelPicture picture={picture} {...FACE} />;
}

export function YourFace({ look }: { look: YourLook }): JSX.Element {
  const picture = useMemo(() => person(yourLook(look), "down", 0), [look]);
  return <PixelPicture picture={picture} {...FACE} />;
}
