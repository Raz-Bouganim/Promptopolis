import type { OutsideReading } from "../../core/town.ts";

/** Each reading starts a `claude` process, so it isn't done more often. */
const PAUSE_MS = 5_000;

/**
 * Keeps reading the sessions that run outside Promptopolis, while the window is visible.
 *
 * @param onReading - `null` when they can't be read
 * @returns stops the reading
 */
export function watchOutsideSessions(
  onReading: (reading: OutsideReading | null) => void,
): () => void {
  // Without the preload bridge there is nothing to read.
  if (!window.promptopolis) return () => {};

  let timer: ReturnType<typeof setTimeout> | undefined;
  let isStopped = false;
  let isReading = false;

  const read = async (): Promise<void> => {
    if (isReading || document.hidden) return;
    clearTimeout(timer);
    isReading = true;
    const reading = await window.promptopolis.readOutsideSessions().catch(() => null);
    isReading = false;
    if (isStopped) return;
    onReading(reading);
    timer = setTimeout(() => void read(), PAUSE_MS);
  };
  const onVisible = (): void => void read();

  document.addEventListener("visibilitychange", onVisible);
  void read();
  return () => {
    isStopped = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
