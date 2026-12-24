import type { ContextReading } from "../core/events.ts";

/** The part of the SDK's `Query` this needs. */
export interface ContextSource {
  getContextUsage(opts: { detail: "summary" }): Promise<{
    totalTokens: number;
    maxTokens: number;
    categories: readonly { tokens: number; kind: "used" | "free" | "buffer" | "deferred" }[];
  }>;
}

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
      const reserved = usage.categories
        .filter((c) => c.kind === "buffer")
        .reduce((sum, c) => sum + c.tokens, 0);
      const reading = {
        usedTokens: usage.totalTokens,
        limitTokens: usage.maxTokens - reserved,
      };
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
