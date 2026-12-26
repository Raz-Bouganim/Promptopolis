// Clouds over an island nobody has used yet. Checked by eye.

import { Container, Graphics, Sprite } from "pixi.js";
import { mistCloud } from "./art/effects.ts";
import type { Point } from "./island/paths.ts";
import type { TextureShelf } from "./textures.ts";

const SHADE = 0x10345a;

type CloudSize = "large" | "medium" | "small";

const SIZES: Readonly<Record<CloudSize, Point>> = {
  large: { x: 88, y: 34 },
  medium: { x: 64, y: 28 },
  small: { x: 48, y: 22 },
};

/** From the middle of the island. */
const CLOUDS: readonly (Point & { readonly size: CloudSize })[] = [
  { x: -140, y: -60, size: "large" },
  { x: -10, y: -84, size: "medium" },
  { x: 120, y: -48, size: "large" },
  { x: -90, y: 30, size: "medium" },
  { x: 50, y: 20, size: "large" },
  { x: -150, y: -4, size: "small" },
  { x: 150, y: 44, size: "medium" },
  { x: -10, y: 84, size: "large" },
];

export interface Mist {
  readonly container: Container;
  update(seconds: number): void;
}

export function createMist(center: Point, shelf: TextureShelf): Mist {
  const container = new Container();
  container.position.set(center.x, center.y);
  const clouds = CLOUDS.map(({ x, y, size }) => {
    const { x: width, y: height } = SIZES[size];
    const cloud = new Container();
    const shade = new Graphics({ alpha: 0.2 });
    for (let row = 0; row < 7; row++) {
      const inset = 6 + Math.abs(row - 3) * 4;
      shade.rect(inset, 52 + row, width - inset * 2, 1);
    }
    shade.fill(SHADE);
    cloud.addChild(shade, new Sprite(shelf.textureOf(mistCloud(width, height))));
    cloud.position.set(x - 40, y - 18);
    container.addChild(cloud);
    return cloud;
  });
  return {
    container,
    update(seconds) {
      clouds.forEach((cloud, i) => {
        cloud.x = CLOUDS[i]!.x - 40 + Math.round(Math.sin(seconds * 0.2 + i * 1.7) * 12);
      });
    },
  };
}
