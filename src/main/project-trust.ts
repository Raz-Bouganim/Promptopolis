import { isTrustedInClaude } from "../agent/own-settings.ts";
import { readTownChoices } from "./town-choices.ts";

/**
 * Whether the user trusts a project, so what it brings along may run. They said so here, or to
 * Claude Code itself.
 *
 * @param project - as `projectRoot` gives it
 */
export function isTrusted(project: string, townFile: string): boolean {
  return readTownChoices(townFile).trusted.includes(project) || isTrustedInClaude(project);
}
