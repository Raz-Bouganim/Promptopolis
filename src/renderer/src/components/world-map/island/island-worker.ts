import { drawIsland, type Island } from "./draw-island.ts";

export interface DrawRequest {
  readonly id: number;
  readonly project: string;
  readonly isOvergrown: boolean;
}

export interface DrawReply {
  readonly id: number;
  readonly island: Island;
}

self.onmessage = ({ data }: MessageEvent<DrawRequest>): void => {
  const reply: DrawReply = { id: data.id, island: drawIsland(data.project, data.isOvergrown) };
  self.postMessage(reply);
};
