import { useEffect, useRef } from "react";
import type { AgentState } from "../../../core/world.ts";
import { helper, lookOf, person } from "./world-map/art/people.ts";
import styles from "./AgentFace.module.css";

const WIDTH = 16;
const HEIGHT = 14;

interface AgentFaceProps {
  agent: Pick<AgentState, "id" | "agentClass" | "parentAgentId">;
}

/** The same head the agent has on the map. */
export function AgentFace({ agent }: AgentFaceProps): JSX.Element {
  const { id, agentClass, parentAgentId } = agent;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = ref.current?.getContext("2d");
    if (!context) return;
    const look = lookOf(id, agentClass);
    const picture = parentAgentId === null ? person(look, "down", 0) : helper(look);
    const image = new ImageData(new Uint8ClampedArray(picture.data), picture.width, picture.height);
    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.putImageData(
      image,
      (WIDTH - picture.width) >> 1,
      Math.max(0, HEIGHT - picture.height) >> 1,
    );
  }, [id, agentClass, parentAgentId]);
  return <canvas className={styles.face} ref={ref} width={WIDTH} height={HEIGHT} aria-hidden />;
}
