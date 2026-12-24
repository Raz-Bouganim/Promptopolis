// The agents on the island, walking to where their work is. Checked by eye.

import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import type { Location } from "../../../../core/events.ts";
import { agentColor } from "../../../../core/text/agent-color.ts";
import type { AgentState } from "../../../../core/world.ts";
import { statusMark } from "./art/marks.ts";
import { helper, lookOf, person, type Stride } from "./art/people.ts";
import type { Facing } from "./art/people-rows.ts";
import type { IslandLayout } from "./island/layout.ts";
import type { Point } from "./island/paths.ts";
import type { TextureShelf } from "./textures.ts";
import { advance, freeSlot, standAt, walkTo, type Walker } from "./walk.ts";

const STRIDES: readonly Stride[] = [0, 1, 2, 3];
const SELECTION_COLOR = 0xffe27a;

export interface CrewMember {
  readonly agent: AgentState;
  /** On the ground, between the feet. */
  readonly feet: Point;
  readonly height: number;
}

export interface Crew {
  readonly marks: Container;
  /** Lines from subagents to their parents. */
  readonly tethers: Graphics;
  show(agents: readonly AgentState[], selectedId: string | null): void;
  update(seconds: number, elapsed: number, isStill: boolean): void;
  members(): CrewMember[];
  /** The places someone has arrived at. */
  busyPlaces(): ReadonlySet<Location>;
}

interface Figure {
  agent: AgentState;
  walker: Walker;
  readonly body: Sprite;
  readonly mark: Sprite;
  readonly pictures: Readonly<Record<Facing, readonly Texture[]>>;
  readonly height: number;
}

/** @param standing - shared with the scenery, so agents pass behind buildings */
export function createCrew(layout: IslandLayout, shelf: TextureShelf, standing: Container): Crew {
  const figures = new Map<string, Figure>();
  const marks = new Container();
  const tethers = new Graphics();
  const selection = new Graphics({ visible: false });
  marks.addChild(selection);
  const markTextures = new Map<AgentState["status"], Texture | null>();
  let selected: string | null = null;

  const markOf = (status: AgentState["status"]): Texture | null => {
    const known = markTextures.get(status);
    if (known !== undefined) return known;
    const picture = statusMark(status);
    const texture = picture && shelf.textureOf(picture);
    markTextures.set(status, texture);
    return texture;
  };

  const arrive = (agent: AgentState): Figure => {
    const isHelper = agent.parentAgentId !== null;
    const slot = freeSlot(agent.location, walkers());
    const pictures = isHelper ? helperPictures(agent, shelf) : personPictures(agent, shelf);
    const body = new Sprite(pictures.down[0]);
    body.anchor.set(0.5, 1);
    const mark = new Sprite();
    mark.anchor.set(0.5, 1);
    standing.addChild(body);
    marks.addChild(mark);
    const walker = standAt(layout, agent.location, slot);
    return { agent, walker, body, mark, pictures, height: body.texture.height };
  };

  function* walkers(except?: string): Generator<Walker> {
    for (const [id, figure] of figures) if (id !== except) yield figure.walker;
  }

  const place = (figure: Figure, elapsed: number, isStill: boolean): void => {
    const { agent, walker, body, mark, pictures } = figure;
    const { x, y } = walker.position;
    const isWalking = walker.route.length > 0;
    // Hands move while it works, in the same rhythm for everyone but not in step.
    const isBusy = agent.status === "working" && !isWalking && !isStill;
    const beat = Math.floor(elapsed * 3) + agent.id.length;
    const stride = isWalking ? Math.floor(walker.strides) % 4 : isBusy && beat % 4 === 2 ? 1 : 0;
    const frames = pictures[walker.facing];
    body.texture = frames[stride % frames.length]!;
    body.scale.x = walker.isFacingLeft ? -1 : 1;
    body.position.set(Math.round(x), Math.round(y) + 1);
    body.zIndex = y;

    const texture = isWalking && !needsYou(agent) ? null : markOf(agent.status);
    mark.visible = texture !== null;
    if (texture) mark.texture = texture;
    const bounce = agent.status === "blocked" && !isStill ? Math.floor(elapsed * 2.5) % 2 : 0;
    mark.position.set(Math.round(x), Math.round(y) - figure.height - 1 - bounce);
  };

  const drawTethers = (): void => {
    tethers.clear();
    for (const { agent, walker } of figures.values()) {
      const parent = agent.parentAgentId && figures.get(agent.parentAgentId);
      if (!parent) continue;
      dottedLine(tethers, walker.position, parent.walker.position);
      tethers.fill(agentColor(agent.id));
    }
  };

  const drawSelection = (elapsed: number, isStill: boolean): void => {
    const figure = selected === null ? undefined : figures.get(selected);
    selection.visible = figure !== undefined;
    if (!figure) return;
    const spread = isStill ? 0 : Math.floor(elapsed * 3) % 2;
    const { x, y } = figure.walker.position;
    selection.clear();
    drawCorners(selection, 11 + spread, figure.height / 2 + 3 + spread);
    selection.position.set(Math.round(x), Math.round(y - figure.height / 2) + 1);
  };

  return {
    marks,
    tethers,
    show(agents, selectedId) {
      selected = selectedId;
      const present = new Set(agents.map((a) => a.id));
      for (const [id, { body, mark }] of figures) {
        if (present.has(id)) continue;
        body.destroy();
        mark.destroy();
        figures.delete(id);
      }
      for (const agent of agents) {
        const figure = figures.get(agent.id);
        if (!figure) {
          figures.set(agent.id, arrive(agent));
          continue;
        }
        figure.agent = agent;
        if (figure.walker.place !== agent.location) {
          const slot = freeSlot(agent.location, walkers(agent.id));
          figure.walker = walkTo(layout, figure.walker, agent.location, slot);
        }
      }
    },
    update(seconds, elapsed, isStill) {
      for (const figure of figures.values()) {
        figure.walker = advance(figure.walker, isStill ? Infinity : seconds);
        place(figure, elapsed, isStill);
      }
      drawTethers();
      drawSelection(elapsed, isStill);
    },
    members: () =>
      [...figures.values()].map(({ agent, walker, height }) => ({
        agent,
        feet: walker.position,
        height,
      })),
    busyPlaces: () =>
      new Set(
        [...figures.values()].filter((f) => f.walker.route.length === 0).map((f) => f.walker.place),
      ),
  };
}

function needsYou({ status }: AgentState): boolean {
  return status === "blocked" || status === "erroring";
}

function personPictures(agent: AgentState, shelf: TextureShelf): Figure["pictures"] {
  const look = lookOf(agent.id, agent.agentClass);
  const strides = (facing: Facing): Texture[] =>
    STRIDES.map((stride) => shelf.textureOf(person(look, facing, stride)));
  return { down: strides("down"), side: strides("side"), up: strides("up") };
}

function helperPictures(agent: AgentState, shelf: TextureShelf): Figure["pictures"] {
  const picture = [shelf.textureOf(helper(lookOf(agent.id, agent.agentClass)))];
  return { down: picture, side: picture, up: picture };
}

function dottedLine(g: Graphics, from: Point, to: Point): void {
  const dots = Math.floor(Math.hypot(to.x - from.x, to.y - from.y) / 5);
  for (let i = 1; i < dots; i++) {
    const share = i / dots;
    const x = from.x + (to.x - from.x) * share;
    const y = from.y + (to.y - from.y) * share;
    g.rect(Math.round(x), Math.round(y) - 2, 2, 2);
  }
}

function drawCorners(g: Graphics, halfWidth: number, halfHeight: number): void {
  const h = Math.round(halfHeight);
  for (const sideX of [-1, 1]) {
    for (const sideY of [-1, 1]) {
      const x = sideX * halfWidth;
      const y = sideY * h;
      g.rect(sideX < 0 ? x : x - 3, y, 4, 1).rect(x, sideY < 0 ? y : y - 3, 1, 4);
    }
  }
  g.fill(SELECTION_COLOR);
}
