import type { AgentClassPolicy } from "./policy.ts";

/** Can take a whole task from reading to committing. The only role that starts subagents,
 *  so a Lookout can't get work done through one. */
export const worker: AgentClassPolicy = {
  name: "Worker",
  purpose: "does the whole task",
  mcp: "settings",
  tools: [
    "Read",
    "Grep",
    "Glob",
    "Write",
    "Edit",
    "MultiEdit",
    "NotebookEdit",
    "Bash",
    "WebSearch",
    "WebFetch",
    "Task",
    "Agent",
  ],
};
