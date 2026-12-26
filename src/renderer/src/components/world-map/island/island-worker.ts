import { drawIsland, type Island } from "./draw-island.ts";
import type { IslandLinks } from "./layout.ts";
import type { IslandLook } from "./look.ts";

export interface DrawRequest {
  readonly id: number;
  readonly look: IslandLook;
  readonly links: IslandLinks;
}

export interface DrawReply {
  readonly id: number;
  readonly island: Island;
}

self.onmessage = ({ data }: MessageEvent<DrawRequest>): void => {
  const reply: DrawReply = { id: data.id, island: drawIsland(data.look, data.links) };
  self.postMessage(reply);
};
