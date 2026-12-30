type Press = Pick<
  KeyboardEvent,
  "key" | "code" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey" | "repeat" | "isComposing"
>;

/** "bare" stands for a key alone outside a field, "held" for one with Command or Ctrl anywhere. */
function wayPressed(press: Press, isTyping: boolean): "bare" | "held" | null {
  if (press.repeat || press.isComposing || press.altKey || press.shiftKey) return null;
  if (press.metaKey !== press.ctrlKey) return "held";
  return press.metaKey || isTyping ? null : "bare";
}

/**
 * Whether a key press means "take me to what's next": N, or Command/Ctrl+J, which also works
 * while typing.
 *
 * @param isTyping - whether the press lands in a field
 */
export function isNextKey(press: Press, isTyping: boolean): boolean {
  const way = wayPressed(press, isTyping);
  return way !== null && isLetter(press, way === "held" ? "j" : "n");
}

/** Whether a key press hides the map or brings it back: M, or Command/Ctrl+B. */
export function isMapKey(press: Press, isTyping: boolean): boolean {
  const way = wayPressed(press, isTyping);
  return way !== null && isLetter(press, way === "held" ? "b" : "m");
}

/** @returns 1-9 for that key, alone or with Command/Ctrl, or `null` */
export function digitPressed(press: Press, isTyping: boolean): number | null {
  if (wayPressed(press, isTyping) === null) return null;
  // By its place, because some layouts type a digit only with Shift.
  const digit = /^Digit([1-9])$/.exec(press.code)?.[1];
  return digit === undefined ? null : Number(digit);
}

/** By the letter it types, or by its place on a keyboard that types no Latin letters. */
function isLetter({ key, code }: Press, letter: string): boolean {
  if (/^[a-z]$/i.test(key)) return key.toLowerCase() === letter;
  return code === `Key${letter.toUpperCase()}`;
}

export function isField(target: EventTarget | null): boolean {
  return target instanceof Element && target.matches("input, textarea, select");
}
