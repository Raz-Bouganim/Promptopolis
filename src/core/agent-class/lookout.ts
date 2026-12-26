import type { AgentClassPolicy } from "./policy.ts";

/** Never gets a tool that edits files or runs commands. */
export const lookout: AgentClassPolicy = {
  name: "Lookout",
  purpose: "only reads and searches",
  mcp: "ask",
  tools: ["Read", "Grep", "Glob", "WebSearch", "WebFetch"],
};
