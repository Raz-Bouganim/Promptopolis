import { Notification } from "electron";
import type { Alert } from "./alerts.ts";

/**
 * Shows a system notification. On a Mac it needs a signed app and the user's permission;
 * without them nothing appears.
 *
 * @returns closes it again
 */
export function notify({ title, project, body }: Alert, onClick: () => void): () => void {
  const isMac = process.platform === "darwin";
  const notification = new Notification({
    title,
    // Only a Mac shows a subtitle.
    ...(isMac ? { subtitle: project, body } : { body: `${project}: ${body}` }),
  });
  notification.on("click", onClick);
  notification.on("failed", (_event, error) => {
    console.warn(`[alerts] the system didn't show a notification: ${error}`);
  });
  notification.show();
  return () => notification.close();
}
