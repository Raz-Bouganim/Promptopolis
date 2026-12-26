import { describe, expect, it } from "vitest";
import type { ContextReading } from "../../core/events.ts";
import { contextMeter, type ContextSource } from "../context-meter.ts";

type Usage = Awaited<ReturnType<ContextSource["getContextUsage"]>>;

const usage = (totalTokens: number, fields: Partial<Usage> = {}): Usage => ({
  totalTokens,
  maxTokens: 400_000,
  autoCompactThreshold: 367_000,
  ...fields,
});

function meter(next: () => Promise<Usage>): {
  readings: ContextReading[];
  measure: () => Promise<void>;
} {
  const readings: ContextReading[] = [];
  return { readings, measure: contextMeter({ getContextUsage: next }, (r) => readings.push(r)) };
}

describe("contextMeter", () => {
  it("measures against where compaction starts, not the full window", async () => {
    const { readings, measure } = meter(() => Promise.resolve(usage(50_000)));
    await measure();
    expect(readings).toEqual([{ usedTokens: 50_000, limitTokens: 367_000 }]);
  });

  it("counts the whole window when nothing compacts it", async () => {
    const { readings, measure } = meter(() =>
      Promise.resolve({ totalTokens: 10, maxTokens: 400_000 }),
    );
    await measure();
    expect(readings).toEqual([{ usedTokens: 10, limitTokens: 400_000 }]);
  });

  it.each([
    ["a smaller window ahead", 400_000, 367_000],
    ["a larger one", 2_000_000, 967_000],
    ["something it can't read", { tokens: 400_000 }, 967_000],
  ])("with %s, measures against what the next request gets", async (_, ahead, limitTokens) => {
    const { readings, measure } = meter(() =>
      Promise.resolve(
        usage(37_000, {
          maxTokens: 1_000_000,
          autoCompactThreshold: 967_000,
          autoWindowAhead: ahead,
        }),
      ),
    );
    await measure();
    expect(readings).toEqual([{ usedTokens: 37_000, limitTokens }]);
  });

  it("reports only changes", async () => {
    const values = [10, 10, 20];
    const { readings, measure } = meter(() => Promise.resolve(usage(values.shift()!)));
    await measure();
    await measure();
    await measure();
    expect(readings.map((r) => r.usedTokens)).toEqual([10, 20]);
  });

  it("survives a stream that closes before answering, then measures again", async () => {
    let fail = true;
    const { readings, measure } = meter(() =>
      fail ? Promise.reject(new Error("closed")) : Promise.resolve(usage(10)),
    );
    await measure();
    fail = false;
    await measure();
    expect(readings).toHaveLength(1);
  });
});
