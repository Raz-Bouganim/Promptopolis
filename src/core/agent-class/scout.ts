import type { AgentClassPolicy } from "./policy.ts";

/** Physically cannot modify anything. Send it into an unfamiliar repo and stop
 *  thinking about it. */
export const scout: AgentClassPolicy = {
  name: "Scout",
  purpose: "explores a codebase",
  mcp: "ask",
  tools: ["Read", "Grep", "Glob", "WebSearch", "WebFetch"],
};
