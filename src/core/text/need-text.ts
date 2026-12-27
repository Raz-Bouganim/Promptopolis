import type { NeedKind } from "../needs.ts";
import { QUESTION_TOOL, questionsIn } from "../questions.ts";
import { taskTitle } from "../tasks.ts";
import type { AgentState } from "../world.ts";
import { agentActivity } from "./agent-activity.ts";
import { bubbleLine } from "./bubble-line.ts";

const HEADLINES: Readonly<Record<NeedKind, string>> = {
  answer: "needs you",
  failed: "stopped",
  finished: "finished",
};

/** "Ada needs you". */
export function needHeadline({ name }: AgentState, kind: NeedKind): string {
  return `${name} ${HEADLINES[kind]}`;
}

/** Which work it is: "shop, Fix the cart total". Only the project for a helper, which has no task. */
export function needContext(agent: AgentState, home: string): string {
  return agent.task === null ? home : `${home}, ${taskTitle(agent)}`;
}

/** What it is about, in one line. */
export function needDetail(agent: AgentState, kind: NeedKind): string {
  switch (kind) {
    case "answer":
      return question(agent) ?? agentActivity(agent);
    case "failed":
      return bubbleLine(agent.turnError ?? agent.exitReason ?? "") || "Something failed";
    case "finished": {
      const last = agent.transcript.at(-1);
      return (last?.role === "assistant" && bubbleLine(last.text)) || "Ready for more";
    }
  }
}

function question({ pendingPermissions }: AgentState): string | null {
  const ask = pendingPermissions[0];
  if (ask?.tool !== QUESTION_TOOL) return null;
  return questionsIn(ask.input)[0]?.text ?? null;
}
