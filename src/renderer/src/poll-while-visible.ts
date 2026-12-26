/**
 * Keeps reading something, one reading at a time, while the window is visible.
 *
 * @param onReading - `null` when it couldn't be read
 * @returns stops the reading
 */
export function pollWhileVisible<T>(
  read: () => Promise<T>,
  onReading: (reading: T | null) => void,
  pauseMs: number,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isStopped = false;
  let isReading = false;

  const next = async (): Promise<void> => {
    if (isReading || document.hidden) return;
    clearTimeout(timer);
    isReading = true;
    const reading = await read().catch(() => null);
    isReading = false;
    if (isStopped) return;
    onReading(reading);
    timer = setTimeout(() => void next(), pauseMs);
  };
  const onVisible = (): void => void next();

  document.addEventListener("visibilitychange", onVisible);
  void next();
  return () => {
    isStopped = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
