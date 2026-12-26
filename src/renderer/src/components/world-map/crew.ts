// The agents on an island up close. Checked by eye.

import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import { agentColor } from "../../../../core/text/agent-color.ts";
import { isWaitingForYou } from "../../../../core/town.ts";
import type { AgentState } from "../../../../core/world.ts";
import { helper, lookOf, person, PERSON_HEIGHT, type Stride } from "./art/people.ts";
import type { Facing } from "./art/people-rows.ts";
import type { Member } from "./company.ts";
import type { Point } from "./island/paths.ts";
import { markTextures } from "./mark-textures.ts";
import type { TextureShelf } from "./textures.ts";

const HELPER_HEIGHT = 10;
const STRIDES: readonly Stride[] = [0, 1, 2, 3];
const SELECTION_COLOR = 0xffe27a;

export interface Crew {
  readonly marks: Container;
  /** Lines from subagents to their parents. */
  readonly tethers: Graphics;
  update(
    members: readonly Member[],
    selectedId: string | null,
    elapsed: number,
    isStill: boolean,
  ): void;
}

interface Figure {
  readonly body: Sprite;
  readonly mark: Sprite;
  readonly pictures: Readonly<Record<Facing, readonly Texture[]>>;
}

export function heightOf(agent: AgentState): number {
  return agent.parentAgentId === null ? PERSON_HEIGHT : HELPER_HEIGHT;
}

/** @param standing - shared with the scenery, so agents pass behind buildings */
export function createCrew(shelf: TextureShelf, standing: Container): Crew {
  const figures = new Map<string, Figure>();
  const marks = new Container();
  const tethers = new Graphics();
  const selection = new Graphics({ visible: false });
  marks.addChild(selection);
  const markOf = markTextures(shelf);

  const arrive = (agent: AgentState): Figure => {
    const pictures =
      agent.parentAgentId === null ? personPictures(agent, shelf) : helperPictures(agent, shelf);
    const body = new Sprite(pictures.down[0]);
    body.anchor.set(0.5, 1);
    const mark = new Sprite();
    mark.anchor.set(0.5, 1);
    standing.addChild(body);
    marks.addChild(mark);
    const figure = { body, mark, pictures };
    figures.set(agent.id, figure);
    return figure;
  };

  const place = (
    { body, mark, pictures }: Figure,
    { agent, walker }: Member,
    elapsed: number,
    isStill: boolean,
  ): void => {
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

    const texture = isWalking && !isWaitingForYou(agent.status) ? null : markOf(agent.status);
    mark.visible = texture !== null;
    if (texture) mark.texture = texture;
    const bounce = agent.status === "blocked" && !isStill ? Math.floor(elapsed * 2.5) % 2 : 0;
    mark.position.set(Math.round(x), Math.round(y) - heightOf(agent) - 1 - bounce);
  };

  const drawTethers = (members: readonly Member[]): void => {
    tethers.clear();
    for (const { agent, walker } of members) {
      const parent = members.find((m) => m.agent.id === agent.parentAgentId);
      if (!parent) continue;
      dottedLine(tethers, walker.position, parent.walker.position);
      tethers.fill(agentColor(agent.id));
    }
  };

  const drawSelection = (member: Member | undefined, elapsed: number, isStill: boolean): void => {
    selection.visible = member !== undefined;
    if (!member) return;
    const spread = isStill ? 0 : Math.floor(elapsed * 3) % 2;
    const { x, y } = member.walker.position;
    const halfHeight = heightOf(member.agent) / 2;
    selection.clear();
    drawCorners(selection, 11 + spread, halfHeight + 3 + spread);
    selection.position.set(Math.round(x), Math.round(y - halfHeight) + 1);
  };

  return {
    marks,
    tethers,
    update(members, selectedId, elapsed, isStill) {
      const present = new Set(members.map((m) => m.agent.id));
      for (const [id, { body, mark }] of figures) {
        if (present.has(id)) continue;
        body.destroy();
        mark.destroy();
        figures.delete(id);
      }
      for (const member of members) {
        place(figures.get(member.agent.id) ?? arrive(member.agent), member, elapsed, isStill);
      }
      drawTethers(members);
      drawSelection(
        members.find((m) => m.agent.id === selectedId),
        elapsed,
        isStill,
      );
    },
  };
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
