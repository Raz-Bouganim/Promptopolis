import type { Texture } from "pixi.js";
import type { AgentStatus } from "../../../../core/world.ts";
import { statusMark } from "./art/marks.ts";
import type { TextureShelf } from "./textures.ts";

/** The mark above an agent's head for each status, drawn once. `null` for no mark. */
export function markTextures(shelf: TextureShelf): (status: AgentStatus) => Texture | null {
  const drawn = new Map<AgentStatus, Texture | null>();
  return (status) => {
    const known = drawn.get(status);
    if (known !== undefined) return known;
    const picture = statusMark(status);
    const texture = picture && shelf.textureOf(picture);
    drawn.set(status, texture);
    return texture;
  };
}
