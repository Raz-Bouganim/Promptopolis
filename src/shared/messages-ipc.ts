import type { SessionChoices } from "../core/session-choices.ts";

/** What Claude can look at. */
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];

export const MAX_IMAGES = 10;
/** Of base64. Ten of these still fit in one request to Claude. */
export const MAX_IMAGE_LENGTH = 2_000_000;

export interface MessageImage {
  readonly name: string;
  readonly mediaType: ImageType;
  /** Base64. */
  readonly data: string;
}

/** What a message can carry besides its text. */
export interface MessageExtras {
  readonly images?: readonly MessageImage[];
  /** Switches the agent to this model, from this message on. */
  readonly model?: string;
}

export interface FindFilesRequest {
  readonly folder: string;
  readonly query: string;
  /** Leaves out what a new copy of the project won't have. */
  readonly onlyCommitted: boolean;
}

export interface ReadChoicesRequest {
  readonly folder: string;
  /** Who gets the message; left out for a new agent. */
  readonly agentId?: string;
}

export const MESSAGES_IPC = {
  /** renderer -> main, invoke: FindFilesRequest -> paths */
  findFiles: "messages:find-files",
  /** renderer -> main, invoke: ReadChoicesRequest -> SessionChoices */
  readChoices: "messages:choices",
} as const;

export interface MessagesBridge {
  /** @returns the best matches, relative to the folder */
  findFiles(req: FindFilesRequest): Promise<string[]>;
  /** What a message can use. Rejects when Claude Code can't say. */
  readChoices(req: ReadChoicesRequest): Promise<SessionChoices>;
}
