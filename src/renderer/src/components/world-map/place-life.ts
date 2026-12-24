// What moves at a place while an agent is there. Checked by eye, not by unit tests.

import { Container, Sprite, type Texture } from "pixi.js";
import type { Location } from "../../../../core/events.ts";
import { flag, flame, lampGlow, lightBeam, smokePuff, type Frame } from "./art/effects.ts";
import { hearthFire, litLamp, litLantern, litShelves, litWindow } from "./art/lights.ts";
import { RAMPS } from "./art/palette.ts";
import type { Pixels } from "./art/pixels.ts";
import type { IslandLayout } from "./island/layout.ts";
import type { Point } from "./island/paths.ts";
import type { TextureShelf } from "./textures.ts";

const FRAMES: readonly Frame[] = [0, 1, 2, 3];
const PUFFS = 4;

type Animate = (seconds: number) => void;

export interface PlaceLife {
  readonly parts: readonly Container[];
  update(seconds: number, busy: ReadonlySet<Location>): void;
}

interface Scene {
  readonly group: Container;
  readonly animate: Animate;
}

export function createPlaceLife({ places }: IslandLayout, shelf: TextureShelf): PlaceLife {
  const scenes: Readonly<Record<Location, Scene>> = {
    library: lightLibrary(places.library, shelf),
    forge: lightForge(places.forge, shelf),
    gym: raiseFlag(places.gym, shelf),
    center: lightLighthouse(places.center, shelf),
    hall: lightCampfire(places.hall, shelf),
  };
  return {
    parts: Object.values(scenes).map((s) => s.group),
    update(seconds, busy) {
      for (const [place, scene] of Object.entries(scenes) as [Location, Scene][]) {
        scene.group.visible = busy.has(place);
        if (scene.group.visible) scene.animate(seconds);
      }
    },
  };
}

/** `depth` is the ground line the group is sorted by among everything standing. */
function groupAt({ x, y }: Point, depth: number): Container {
  const group = new Container({ zIndex: depth });
  group.position.set(x, y);
  return group;
}

function add(group: Container, texture: Texture, x: number, y: number): Sprite {
  const sprite = new Sprite(texture);
  sprite.position.set(x, y);
  group.addChild(sprite);
  return sprite;
}

function lightLibrary(at: Point, shelf: TextureShelf): Scene {
  const group = groupAt(at, at.y + 9.5);
  const shelves = shelf.textureOf(litShelves());
  add(group, shelves, -29, -26);
  add(group, shelves, 12, -26);
  const glow = shelf.textureOf(lampGlow());
  const lamp = shelf.textureOf(litLamp());
  for (const x of [-34, 34]) {
    add(group, glow, x - 11, -24);
    add(group, lamp, x - 2, -14);
  }
  return { group, animate: () => undefined };
}

function lightForge(at: Point, shelf: TextureShelf): Scene {
  const group = groupAt(at, at.y + 0.5);
  const fires = texturesOf(shelf, hearthFire);
  const fire = add(group, shelf.textureOf(hearthFire(0)), 7, -22);
  const sizes = [2, 4, 3, 1].map((radius) => shelf.textureOf(smokePuff(radius)));
  const puffs = Array.from({ length: PUFFS }, () => {
    const puff = add(group, sizes[0]!, 0, 0);
    puff.anchor.set(0.5);
    return puff;
  });
  return {
    group,
    animate(seconds) {
      fire.texture = frameAt(fires, seconds * 6);
      const drift = (Math.floor(seconds * 6) / 6) * 0.22;
      puffs.forEach((puff, i) => {
        const age = (drift + i / PUFFS) % 1;
        puff.texture = sizes[age < 0.2 ? 0 : age < 0.55 ? 1 : age < 0.85 ? 2 : 3]!;
        puff.position.set(Math.round(22 + age * 16), Math.round(-72 - age * 34));
      });
    },
  };
}

function raiseFlag(at: Point, shelf: TextureShelf): Scene {
  const group = groupAt(at, at.y - 9.5);
  const frames = texturesOf(shelf, (frame) => flag(frame, RAMPS.gold));
  const cloth = add(group, frameAt(frames, 0), 43, -52);
  return {
    group,
    animate(seconds) {
      cloth.texture = frameAt(frames, seconds * 6);
    },
  };
}

function lightLighthouse(at: Point, shelf: TextureShelf): Scene {
  const group = groupAt(at, at.y + 0.5);
  const beam = shelf.textureOf(lightBeam());
  const right = add(group, beam, 25, -83);
  const left = add(group, beam, 12, -83);
  left.scale.x = -1;
  add(group, shelf.textureOf(litLantern()), 14, -78);
  add(group, shelf.textureOf(litWindow()), -9, -21);
  return {
    group,
    animate(seconds) {
      const beat = Math.floor(seconds * 1.5) % 4;
      right.visible = beat !== 1;
      left.visible = beat !== 3;
    },
  };
}

function lightCampfire(at: Point, shelf: TextureShelf): Scene {
  const group = groupAt(at, at.y + 6.5);
  const frames = texturesOf(shelf, flame);
  const fire = add(group, frameAt(frames, 0), -10, -17);
  return {
    group,
    animate(seconds) {
      fire.texture = frameAt(frames, seconds * 6);
    },
  };
}

function texturesOf(shelf: TextureShelf, draw: (frame: Frame) => Pixels): Texture[] {
  return FRAMES.map((frame) => shelf.textureOf(draw(frame)));
}

function frameAt(frames: readonly Texture[], beat: number): Texture {
  return frames[Math.floor(beat) % frames.length]!;
}
