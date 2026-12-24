import { BufferImageSource, Texture } from "pixi.js";
import type { Pixels } from "./art/pixels.ts";

/** Hands out one texture per picture and frees them all at once. */
export interface TextureShelf {
  textureOf(picture: Pixels): Texture;
  destroy(): void;
}

export function createTextureShelf(): TextureShelf {
  const textures = new Map<Pixels, Texture>();
  return {
    textureOf(picture) {
      const existing = textures.get(picture);
      if (existing) return existing;
      const texture = new Texture({ source: pictureSource(picture, "nearest") });
      textures.set(picture, texture);
      return texture;
    },
    destroy() {
      for (const texture of textures.values()) texture.destroy(true);
      textures.clear();
    },
  };
}

export function pictureSource(
  { width, height, data }: Pixels,
  scaleMode: "nearest" | "linear",
): BufferImageSource {
  return new BufferImageSource({
    resource: withAlphaApplied(data),
    width,
    height,
    format: "rgba8unorm",
    alphaMode: "premultiplied-alpha",
    scaleMode,
  });
}

function withAlphaApplied(data: Uint8ClampedArray): Uint8Array {
  const result = Uint8Array.from(data);
  for (let i = 0; i < result.length; i += 4) {
    const alpha = (result[i + 3] ?? 0) / 255;
    if (alpha === 1) continue;
    for (let channel = i; channel < i + 3; channel++) {
      result[channel] = Math.round((result[channel] ?? 0) * alpha);
    }
  }
  return result;
}
