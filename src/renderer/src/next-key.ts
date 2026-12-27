type Press = Pick<
  KeyboardEvent,
  "key" | "code" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey" | "repeat" | "isComposing"
>;

/**
 * Whether a key press means "take me to what's next": N, or Command/Ctrl+J, which also works
 * while typing.
 *
 * @param isTyping - whether the press lands in a field
 */
export function isNextKey(press: Press, isTyping: boolean): boolean {
  if (press.repeat || press.isComposing || press.altKey || press.shiftKey) return false;
  if (press.metaKey !== press.ctrlKey) return isLetter(press, "j");
  return !press.metaKey && !isTyping && isLetter(press, "n");
}

/** By the letter it types, or by its place on a keyboard that types no Latin letters. */
function isLetter({ key, code }: Press, letter: string): boolean {
  if (/^[a-z]$/i.test(key)) return key.toLowerCase() === letter;
  return code === `Key${letter.toUpperCase()}`;
}

export function isField(target: EventTarget | null): boolean {
  return target instanceof Element && target.matches("input, textarea, select");
}
