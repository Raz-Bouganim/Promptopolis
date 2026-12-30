import { useEffect, useState } from "react";
import { NO_OWN_SETTINGS, type OwnSettings } from "../../../core/own-settings.ts";

/**
 * What a folder's project brings along for Claude Code. Read again when the window gets the
 * focus back, because the user can also trust it in a terminal.
 *
 * @param trusted - the projects trusted here, so a change is read again
 */
export function useOwnSettings(folder: string, trusted: readonly string[]): OwnSettings {
  const [read, setRead] = useState({ folder: "", settings: NO_OWN_SETTINGS });

  useEffect(() => {
    if (!folder || !window.promptopolis) return;
    let isStale = false;
    const reread = (): void => {
      window.promptopolis
        .readOwnSettings(folder)
        .then((settings) => {
          if (!isStale) setRead({ folder, settings });
        })
        .catch((error: unknown) => console.warn("a project's settings couldn't be read", error));
    };
    reread();
    window.addEventListener("focus", reread);
    return () => {
      isStale = true;
      window.removeEventListener("focus", reread);
    };
  }, [folder, trusted]);

  return read.folder === folder ? read.settings : NO_OWN_SETTINGS;
}
