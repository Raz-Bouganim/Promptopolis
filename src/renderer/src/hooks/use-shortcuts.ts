import { useEffect } from "react";
import { digitPressed, isField, isMapKey, isNextKey } from "../shortcuts.ts";

/** What each key does now. `null` leaves the key to the page. */
export interface ShortcutActions {
  readonly goToNext: (() => void) | null;
  /** Gets the digit, 1-9. */
  readonly showView: ((digit: number) => void) | null;
  readonly toggleMap: (() => void) | null;
  readonly goBack: () => void;
}

/** Listens for the app's keys, wherever the focus is. */
export function useShortcuts(actions: ShortcutActions): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      // Whatever has the focus comes first, such as a field that has its own use for Escape.
      if (e.defaultPrevented) return;
      const action = actionFor(e, actions);
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });
}

function actionFor(e: KeyboardEvent, actions: ShortcutActions): (() => void) | null {
  const isTyping = isField(e.target);
  if (e.key === "Escape") return e.isComposing ? null : actions.goBack;
  if (isNextKey(e, isTyping)) return actions.goToNext;
  if (isMapKey(e, isTyping)) return actions.toggleMap;
  const digit = digitPressed(e, isTyping);
  const { showView } = actions;
  return digit === null || showView === null ? null : () => showView(digit);
}
