import { QUESTION_TOOL } from "../questions.ts";
import type { AgentState } from "../world.ts";
import { describeImpact, toolImpact } from "./tool-impact.ts";
import { toolLabel, toolTarget } from "./tool-labels.ts";

/** "Reading cart.ts": what goes before the target, and what stands alone without one. */
interface Phrase {
  readonly doing: string;
  readonly alone: string;
}

const PHRASES: Readonly<Record<string, Phrase>> = {
  Read: { doing: "Reading", alone: "Reading a file" },
  Edit: { doing: "Editing", alone: "Editing a file" },
  MultiEdit: { doing: "Editing", alone: "Editing a file" },
  NotebookEdit: { doing: "Editing", alone: "Editing a notebook" },
  Write: { doing: "Writing", alone: "Writing a file" },
  Bash: { doing: "Running", alone: "Running a command" },
  Grep: { doing: "Searching for", alone: "Searching" },
  Glob: { doing: "Looking for files:", alone: "Looking for files" },
  WebFetch: { doing: "Reading", alone: "Reading a web page" },
  WebSearch: { doing: "Searching the web for", alone: "Searching the web" },
  Agent: { doing: "Getting help:", alone: "Getting help" },
  Task: { doing: "Getting help:", alone: "Getting help" },
  Skill: { doing: "Using the skill", alone: "Using a skill" },
  ToolSearch: { doing: "Looking for a tool:", alone: "Looking for a tool" },
};

/** What an agent is doing now, in a few words, from its latest events. */
export function agentActivity(agent: AgentState): string {
  switch (agent.status) {
    case "spawning":
      return "Getting ready";
    case "thinking":
      return "Thinking";
    case "waiting":
      return "Waiting for background work";
    case "idle":
      return `${agent.wasInterrupted ? "Interrupted" : "Idle"}, ready for more`;
    case "exited":
      return ending(agent);
    case "working":
      return currentWork(agent);
    case "blocked":
      return request(agent);
    case "erroring":
      return failure(agent);
  }
}

/** A helper ends when its work is done, so only its task's agent can end too early. */
function ending({ exitCode, exitReason, parentAgentId }: AgentState): string {
  const isExpected = exitCode === 0 || exitReason === null || exitReason === "stopped";
  if (isExpected || parentAgentId !== null) return "Session ended";
  return `Ended: ${exitReason}`;
}

function currentWork({ activeTools, recentTools }: AgentState): string {
  const latest = activeTools.at(-1);
  if (!latest) return "Working";
  const target = recentTools.find((t) => t.toolCallId === latest.toolCallId)?.target;
  const phrase = PHRASES[latest.tool];
  if (!phrase) return `Using ${toolLabel(latest.tool)}`;
  return target ? `${phrase.doing} ${target}` : phrase.alone;
}

function request({ pendingPermissions }: AgentState): string {
  const ask = pendingPermissions[0];
  if (!ask) return "Needs you";
  if (ask.tool === QUESTION_TOOL) return "Has a question for you";
  const target = toolTarget(ask.tool, ask.input);
  return `Asks to ${describeImpact(toolImpact(ask.tool, ask.input))}${target ? `: ${target}` : ""}`;
}

function failure({ turnError, recentTools }: AgentState): string {
  if (turnError) return `Stopped: ${turnError}`;
  const failed = recentTools.filter((t) => t.ok === false).at(-1);
  return failed ? `${failed.target ?? toolLabel(failed.tool)} failed` : "Something failed";
}
