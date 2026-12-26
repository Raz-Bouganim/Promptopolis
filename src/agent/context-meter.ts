import type { ContextReading } from "../core/events.ts";

/** The part of the SDK's `Query` this needs. */
export interface ContextSource {
  getContextUsage(opts: { detail: "summary" }): Promise<{
    totalTokens: number;
    maxTokens: number;
    autoCompactThreshold?: number;
    /**
     * The smaller window the next request gets, while `maxTokens` is still the model's. Internal to
     * Claude Code and not in the SDK's types, so it may be missing or change.
     */
    autoWindowAhead?: unknown;
  }>;
}

type Usage = Awaited<ReturnType<ContextSource["getContextUsage"]>>;

/**
 * Reads how full a session's context is, reporting only changes.
 *
 * @param onReading - called at most once per distinct reading
 * @returns ask for a fresh reading; a call while one is pending does nothing
 */
export function contextMeter(
  source: ContextSource,
  onReading: (reading: ContextReading) => void,
): () => Promise<void> {
  let pending = false;
  let last: ContextReading | null = null;

  return async () => {
    if (pending) return;
    pending = true;
    try {
      const usage = await source.getContextUsage({ detail: "summary" });
      const reading = { usedTokens: usage.totalTokens, limitTokens: limitOf(usage) };
      if (reading.limitTokens <= 0) return;
      if (last?.usedTokens === reading.usedTokens && last.limitTokens === reading.limitTokens) {
        return;
      }
      last = reading;
      onReading(reading);
    } catch {
      // Rejects when the stream closes first; the previous reading stands.
    } finally {
      pending = false;
    }
  };
}

/** Where Claude Code will compact the conversation, or the whole window when it never does. */
function limitOf({ maxTokens, autoCompactThreshold, autoWindowAhead }: Usage): number {
  const reserved = maxTokens - (autoCompactThreshold ?? maxTokens);
  const isShrinking = typeof autoWindowAhead === "number" && autoWindowAhead > reserved;
  return (isShrinking ? Math.min(maxTokens, autoWindowAhead) : maxTokens) - reserved;
}
