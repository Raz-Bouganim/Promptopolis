import type { Island } from "./island/draw-island.ts";
import type { DrawReply, DrawRequest } from "./island/island-worker.ts";

/** Draws islands in the background, one at a time, in the order they are asked for. */
export interface IslandStudio {
  draw(project: string, isOvergrown: boolean, done: (island: Island) => void): void;
  close(): void;
}

export function openStudio(): IslandStudio {
  const worker = new Worker(new URL("./island/island-worker.ts", import.meta.url), {
    type: "module",
  });
  const waiting = new Map<number, (island: Island) => void>();
  let lastId = 0;
  worker.onmessage = ({ data }: MessageEvent<DrawReply>): void => {
    waiting.get(data.id)?.(data.island);
    waiting.delete(data.id);
  };
  worker.onerror = (event): void => {
    console.error("[map] an island couldn't be drawn", event.message);
  };
  return {
    draw(project, isOvergrown, done) {
      const id = ++lastId;
      waiting.set(id, done);
      const request: DrawRequest = { id, project, isOvergrown };
      worker.postMessage(request);
    },
    close: () => worker.terminate(),
  };
}
