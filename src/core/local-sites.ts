// Websites served from this computer, which are all the preview opens.

const LOCAL_HOST =
  /^(?:localhost|[a-z0-9-]+(?:\.[a-z0-9-]+)*\.localhost|127(?:\.\d{1,3}){3}|\[::1\])$/i;

/** What a server prints when it listens everywhere. No browser can open them. */
const EVERYWHERE = ["0.0.0.0", "[::]"];

// eslint-disable-next-line no-control-regex -- escape sequences are made of control characters
const ESCAPES = /\u001b(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007\u001b]*(?:\u0007|\u001b\\))/g;

/** Only with what ends it, because output arrives in pieces. */
const PRINTED = /\bhttps?:\/\/[^\s"'`<>()]+(?=[\s"'`<>()])/g;

/**
 * The address of a site on this computer.
 *
 * @param text - an address, with or without `http://`, or only a port
 * @returns `null` for anything else
 */
export function localSite(text: string): string | null {
  const typed = text.trim();
  const full = /^\d+$/.test(typed)
    ? `http://localhost:${typed}`
    : /^[a-z][a-z0-9+.-]*:\/\//i.test(typed)
      ? typed
      : `http://${typed}`;
  if (!URL.canParse(full)) return null;
  const url = new URL(full);
  if (EVERYWHERE.includes(url.hostname)) url.hostname = "localhost";
  const isWeb = url.protocol === "http:" || url.protocol === "https:";
  // A name before the host could pass for the host.
  const isPlain = url.username === "" && url.password === "";
  return isWeb && isPlain && LOCAL_HOST.test(url.hostname) ? url.href : null;
}

/** The sites a program printed, in order, each once. */
export function sitesIn(output: string): string[] {
  const printed = output.replace(ESCAPES, "").match(PRINTED) ?? [];
  return [...new Set(printed.flatMap((text) => localSite(text.replace(/[.,;:!?]+$/, "")) ?? []))];
}

/** "localhost:5173/about" */
export function siteLabel(url: string): string {
  const { host, pathname } = new URL(url);
  return pathname === "/" ? host : `${host}${pathname}`;
}
