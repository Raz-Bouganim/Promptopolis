import {
  query,
  type Query,
  type SDKUserMessage,
  type SlashCommand,
} from "@anthropic-ai/claude-agent-sdk";
import type { Model, SessionChoices } from "../core/session-choices.ts";
import { findOwnSettings } from "./own-settings.ts";

const TIMEOUT_MS = 15_000;

/** They change a terminal's own screen, or are Claude Code's internals. */
const NOT_FOR_MESSAGES = new Set(["color", "focus", "doctor", "reload-plugins", "heapdump"]);

function isForMessages({ name, description }: SlashCommand): boolean {
  return (
    !NOT_FOR_MESSAGES.has(name) && !name.startsWith("__") && !description.startsWith("(removed)")
  );
}

/** `default` is mostly another name for a model that is listed too. */
function withoutDoubles(models: readonly Model[]): Model[] {
  return models.filter(
    (m) => m.value !== "default" || !models.some((other) => other !== m && other.id === m.id),
  );
}

function hasOwnCommands(folder: string): boolean {
  return findOwnSettings(folder).some((path) => /\.claude[\\/](skills|commands)$/.test(path));
}

/** @param loadsProjectSettings - whether the session was started with what the project brings */
export async function choicesOf(
  session: Query,
  folder: string,
  loadsProjectSettings: boolean,
): Promise<SessionChoices> {
  const [commands, models] = await Promise.all([
    session.supportedCommands(),
    session.supportedModels(),
  ]);
  return {
    commands: commands.filter(isForMessages).map((c) => ({
      name: c.name,
      description: c.description,
      argumentHint: c.argumentHint,
      isBuiltIn: c.builtin === true,
    })),
    models: withoutDoubles(
      models.map((m) => ({
        value: m.value,
        id: m.resolvedModel ?? m.value,
        name: m.displayName,
        description: m.description,
      })),
    ),
    leavesOutProject: !loadsProjectSettings && hasOwnCommands(folder),
  };
}

// eslint-disable-next-line require-yield
async function* sayNothing(signal: AbortSignal): AsyncGenerator<SDKUserMessage> {
  await new Promise((resolve) => signal.addEventListener("abort", resolve));
}

/**
 * Asks a Claude Code that is started for it and closed again, and never gets a message.
 *
 * @param loadsProjectSettings - only for a project the user trusts: its settings can run commands
 */
export async function readChoices(
  folder: string,
  loadsProjectSettings: boolean,
): Promise<SessionChoices> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const session = query({
      prompt: sayNothing(abort.signal),
      options: {
        cwd: folder,
        abortController: abort,
        ...(!loadsProjectSettings && { settingSources: ["user"] }),
        // Asking must not set anything off.
        settings: { disableAllHooks: true },
        strictMcpConfig: true,
        persistSession: false,
      },
    });
    return await choicesOf(session, folder, loadsProjectSettings);
  } finally {
    clearTimeout(timer);
    abort.abort();
  }
}
