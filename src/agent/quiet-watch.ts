/** The SDK messages this reads; everything else is ignored. */
interface StateMessage {
  readonly type: string;
  readonly subtype?: string;
  readonly state?: string;
  readonly tasks?: readonly { readonly ambient?: boolean }[];
}

/**
 * Watches for the moment nothing in a session is running any more. The SDK calls a
 * session idle while a background shell still runs, so idle alone isn't enough.
 *
 * @returns feed it every SDK message; it answers when that message changed the session
 */
export function quietWatch(): (raw: unknown) => "quiet" | "busy" | null {
  let isIdle = false;
  let liveTasks = 0;
  let wasQuiet = false;

  return (raw) => {
    const msg = raw as StateMessage;
    if (msg.type !== "system") return null;
    if (msg.subtype === "session_state_changed") isIdle = msg.state === "idle";
    else if (msg.subtype === "background_tasks_changed") {
      // Ambient tasks are watchers, not work.
      liveTasks = (msg.tasks ?? []).filter((t) => !t.ambient).length;
    } else return null;

    const isQuiet = isIdle && liveTasks === 0;
    if (isQuiet === wasQuiet) return null;
    wasQuiet = isQuiet;
    return isQuiet ? "quiet" : "busy";
  };
}
