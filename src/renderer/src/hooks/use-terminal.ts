import { useEffect, type RefObject } from "react";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal, type ITheme } from "@xterm/xterm";
import { localSite } from "../../../core/local-sites.ts";

const THEME: ITheme = {
  background: "#182237",
  foreground: "#fffaea",
  cursor: "#ffe27a",
  cursorAccent: "#182237",
  selectionBackground: "#4d659a",
  black: "#2b2438",
  red: "#ff9c7e",
  green: "#9fd67e",
  yellow: "#ffe27a",
  blue: "#8fb8f0",
  magenta: "#dba6e8",
  cyan: "#a9dfe6",
  white: "#e4dcc4",
  brightBlack: "#8c9dbb",
  brightRed: "#ffb8a2",
  brightGreen: "#bfe8a4",
  brightYellow: "#fff0b0",
  brightBlue: "#b5d1f7",
  brightMagenta: "#ecc8f4",
  brightCyan: "#cbeff3",
  brightWhite: "#ffffff",
};

/** An escape in copied text could end the paste early and have the rest run as typed. */
// eslint-disable-next-line no-control-regex -- it is about control characters
const UNSAFE_TO_PASTE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g;

interface TerminalOptions {
  readonly id: string;
  /** Whether it takes the keyboard at once. */
  readonly hasFocus: boolean;
  /** A click on a link to a site on this computer. The same function on every render. */
  readonly onSite: (url: string) => void;
}

/** Shows one of `main/`'s terminals in an element, and types in it. */
export function useTerminal(
  ref: RefObject<HTMLElement>,
  { id, hasFocus, onSite }: TerminalOptions,
): void {
  useEffect(() => {
    const element = ref.current;
    if (!element || !window.promptopolis) return;
    const { promptopolis } = window;
    const terminal = new Terminal({
      theme: THEME,
      fontFamily: getComputedStyle(element).getPropertyValue("--font-code"),
      fontSize: 14,
      minimumContrastRatio: 4.5,
      scrollback: 5_000,
      // Its own handler opens any address after a question that would block the whole app.
      linkHandler: {
        activate: (_event, address) => {
          const url = localSite(address);
          if (url !== null) onSite(url);
        },
      },
    });
    const fit = new FitAddon();
    terminal.loadAddon(fit);
    terminal.open(element);

    const paste = (e: ClipboardEvent): void => {
      e.preventDefault();
      e.stopPropagation();
      const text = e.clipboardData?.getData("text/plain") ?? "";
      terminal.paste(text.replace(UNSAFE_TO_PASTE, ""));
    };
    element.addEventListener("paste", paste, true);

    /** A program's questions to the terminal were answered when they were first shown. */
    let isRepeating = false;
    terminal.onData((text) => {
      if (!isRepeating) promptopolis.typeInTerminal(id, text);
    });
    terminal.onResize((size) => promptopolis.resizeTerminal(id, size));

    let hasStarted = false;
    const detach = promptopolis.attachTerminal(id, ({ text, kind }) => {
      if (kind === "start") {
        hasStarted = true;
        isRepeating = true;
        terminal.reset();
        terminal.write(text, () => {
          isRepeating = false;
        });
      } else if (hasStarted) {
        terminal.write(text, () => promptopolis.terminalShown(id, text.length));
      }
    });

    const resize = new ResizeObserver(() => fit.fit());
    resize.observe(element);
    fit.fit();
    promptopolis.resizeTerminal(id, { cols: terminal.cols, rows: terminal.rows });
    if (hasFocus) terminal.focus();

    return () => {
      resize.disconnect();
      detach();
      element.removeEventListener("paste", paste, true);
      terminal.dispose();
    };
    // `hasFocus` only counts at the start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, id, onSite]);
}
