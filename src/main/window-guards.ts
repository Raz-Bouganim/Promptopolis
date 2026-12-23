import type { WebContents } from "electron";

/**
 * Whether a navigation stays on the app's own page, so a reload is allowed.
 *
 * @param target - the URL being navigated to; unparseable reads as false
 * @param appUrl - the URL the window was loaded with
 */
export function isAppPage(target: string, appUrl: string): boolean {
  if (!URL.canParse(target)) return false;
  const to = new URL(target);
  const app = new URL(appUrl);
  // Not `origin`: every file: URL has the origin "null".
  return to.protocol === app.protocol && to.host === app.host && to.pathname === app.pathname;
}

/** Keeps a window on `appUrl`: no popups, no navigating or redirecting any frame elsewhere. */
export function lockToAppPage(contents: WebContents, appUrl: string): void {
  contents.setWindowOpenHandler(({ url }) => {
    console.warn(`[window] blocked opening ${url}`);
    return { action: "deny" };
  });

  const blockForeign = (event: { url: string; preventDefault: () => void }): void => {
    if (isAppPage(event.url, appUrl)) return;
    console.warn(`[window] blocked navigation to ${event.url}`);
    event.preventDefault();
  };
  // Also fires for the main frame, so `will-navigate` would be redundant.
  contents.on("will-frame-navigate", blockForeign);
  contents.on("will-redirect", blockForeign);
}
