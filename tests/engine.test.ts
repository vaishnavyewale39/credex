import { describe, expect, it } from "vitest";
import { getModelById } from "@/lib/data/models";
import { getModelTier } from "@/lib/data/tiers";
import {
  COMMITTED_CAPACITY_DISCOUNT,
  optimizeLine,
  optimizeWorkload,
} from "@/lib/engine";
import type { WorkloadLine } from "@/lib/schemas/workload";

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "line-1",
    label: "Test workload",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 100_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.6,
    batchableShare: 0.5,
    ...overrides,
  };
}

describe("Meterline cost engine", () => {
  it("matches hand-calculated baseline current monthly cost", () => {
    // 100,000 req * 2,000 in = 200M input tokens * $8.00/1M = $1,600.00
    // 100,000 req * 500 out = 50M output tokens * $40.00/1M = $2,000.00
    // Total = $3,600.00 (360,000 cents)
    const result = optimizeLine(
      makeLine({
        provider: "openai",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 100_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 500,
      }),
    );

    expect(result.currentCostCents).toBe(360_000);
    expect(result.currentCost).toBe(3600);
  });

  it("ensures downgrade respects the quality tier requirement", () => {
    // must_stay_frontier requires Tier 1 for code_generation
    const frontierLine = optimizeLine(
      makeLine({
        provider: "openai",
        modelId: "gpt-6.3-astra",
        taskType: "code_generation",
        qualityRequirement: "must_stay_frontier",
      }),
    );
    expect(getModelTier(frontierLine.recommendedModelId, "code_generation")).toBe(1);

    // good_enough allows Tier 1 or 2 for rag_qa
    const strongLine = optimizeLine(
      makeLine({
        provider: "anthropic",
        modelId: "claude-fable-5-2",
        taskType: "rag_qa",
        qualityRequirement: "good_enough",
      }),
    );
    expect(
      getModelTier(strongLine.recommendedModelId, "rag_qa"),
    ).toBeLessThanOrEqual(2);

    // cheapest_that_works allows Tier 3
    const cheapLine = optimizeLine(
      makeLine({
        provider: "openai",
        modelId: "gpt-6.3-astra",
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
      }),
    );
    expect(cheapLine.strategyChosen).toBe("downgrade");
    expect(cheapLine.recommendedModelId).toBe("openai/gpt-oss-20b");
  });

  it("computes caching on the recommended model, never on the replaced model", () => {
    // Start on expensive GPT-6.3 Astra ($8/$40, cached read $0.40, 1.25x write $10.00)
    // Downgrades to GPT-OSS 20B ($0.075/$0.30, cached read $0.0375, no write fee)
    const line = makeLine({
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 1_000_000,
      avgInputTokens: 2_000, // 2B input tokens/month
      avgOutputTokens: 200,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.8,
      batchableShare: 0,
    });

    const result = optimizeLine(line);
    expect(result.strategyChosen).toBe("downgrade");
    expect(result.recommendedModelId).toBe("openai/gpt-oss-20b");

    // If caching had mistakenly been calculated on GPT-6.3 Astra,
    // saving would be > $10,000/month — larger than the ENTIRE recommended model cost!
    const recommendedListCostCents =
      result.currentCostCents - result.savingsCents.modelStrategy;
    expect(result.savingsCents.caching).toBeGreaterThan(0);
    expect(result.savingsCents.caching).toBeLessThan(recommendedListCostCents);

    // Verify exact caching delta on openai/gpt-oss-20b:
    // prefix = 1,600M tokens; 95% read @ $0.0375, 5% write @ $0.075 vs standard $0.075
    // savings = 1600 * 0.95 * (0.075 - 0.0375) = $57.00 = 5,700 cents
    expect(result.savingsCents.caching).toBe(5_700);
  });

  it("never stacks routing and downgrade together", () => {
    // Force a case where routing beats downgrade OR downgrade beats routing
    const downgradeCase = optimizeLine(
      makeLine({
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
      }),
    );
    expect(downgradeCase.strategyChosen).toBe("downgrade");
    expect(downgradeCase.routingSplit).toBeNull();

    // Already on a model where routing is cheaper than staying (no cheaper model meets Tier 1 for agentic)
    // deepseek-v4-pro is NOT Tier 1 for agentic; gpt-6.3-astra vs deepseek-v4-pro:
    // Let's check cheapest Tier 1 for agentic: gemini-4-carbon ($4/$20) vs claude-opus-5-5 ($4/$20)
    // On gemini-4-carbon, no strictly cheaper Tier 1 model exists, so routing wins!
    const routingCase = optimizeLine(
      makeLine({
        provider: "google",
        modelId: "gemini-4-carbon",
        taskType: "agentic",
        qualityRequirement: "must_stay_frontier",
        requestsPerMonth: 100_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 500,
      }),
    );
    expect(routingCase.strategyChosen).toBe("routing");
    expect(routingCase.recommendedModelId).toBe("gemini-4-carbon");
    expect(routingCase.routingSplit).not.toBeNull();
    expect(routingCase.routingSplit?.smallModelId).toBe("gemini-3.5-flash-lite");
    expect(routingCase.routingSplit?.primaryShare).toBeCloseTo(0.9);
    expect(routingCase.routingSplit?.smallShare).toBeCloseTo(0.1);
  });

  it("ensures lever attributions sum exactly to total savings across single and multi-line workloads", () => {
    const workload: WorkloadLine[] = [
      makeLine({ id: "l1", provider: "openai", modelId: "gpt-6.3-astra", requestsPerMonth: 73_219, avgInputTokens: 1_843, avgOutputTokens: 417, repeatedPrefixShare: 0.67, batchableShare: 0.43 }),
      makeLine({ id: "l2", provider: "anthropic", modelId: "claude-opus-5-5", requestsPerMonth: 211_555, avgInputTokens: 3_111, avgOutputTokens: 789, taskType: "code_generation", qualityRequirement: "must_stay_frontier", repeatedPrefixShare: 0.72, batchableShare: 0.35 }),
      makeLine({ id: "l3", provider: "deepseek", modelId: "deepseek-v4-pro", requestsPerMonth: 500_000, avgInputTokens: 900, avgOutputTokens: 300, taskType: "summarisation", qualityRequirement: "good_enough", repeatedPrefixShare: 0.5, batchableShare: 0.9 }),
      makeLine({ id: "l4", provider: "groq", modelId: "openai/gpt-oss-120b", requestsPerMonth: 300_000, avgInputTokens: 1_500, avgOutputTokens: 250, taskType: "chat", qualityRequirement: "cheapest_that_works", repeatedPrefixShare: 0.4, batchableShare: 0.5 }),
    ];

    const result = optimizeWorkload(workload);

    for (const line of result.lines) {
      const sum =
        line.savingsCents.modelStrategy +
        line.savingsCents.batch +
        line.savingsCents.caching +
        line.savingsCents.committedCapacity;
      expect(sum).toBe(line.savingsCents.total);
      expect(line.currentCostCents - line.optimisedCostCents).toBe(line.savingsCents.total);
    }

    const monthlySum =
      result.monthly.savingsCents.modelStrategy +
      result.monthly.savingsCents.batch +
      result.monthly.savingsCents.caching +
      result.monthly.savingsCents.committedCapacity;
    expect(monthlySum).toBe(result.monthly.savingsCents.total);
    expect(result.monthly.currentCostCents - result.monthly.optimisedCostCents).toBe(
      result.monthly.savingsCents.total,
    );

    expect(result.annual.currentCostCents).toBe(result.monthly.currentCostCents * 12);
    expect(result.annual.optimisedCostCents).toBe(result.monthly.optimisedCostCents * 12);
    expect(result.annual.savingsCents.total).toBe(result.monthly.savingsCents.total * 12);
  });

  it("flags alreadyEfficient when monthly savings are under $50 and highSavingsFlag above $1,000", () => {
    // Tiny workload on smallest model
    const small = optimizeLine(
      makeLine({
        provider: "groq",
        modelId: "openai/gpt-oss-20b",
        requestsPerMonth: 10_000,
        avgInputTokens: 500,
        avgOutputTokens: 200,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0.2,
        batchableShare: 0.2,
      }),
    );
    expect(small.alreadyEfficient).toBe(true);
    expect(small.highSavingsFlag).toBe(false);
    expect(small.savingsCents.total).toBeLessThan(5_000);

    // Large frontier workload
    const large = optimizeLine(
      makeLine({
        provider: "openai",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 200_000,
        avgInputTokens: 3_000,
        avgOutputTokens: 800,
        taskType: "chat",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0.7,
        batchableShare: 0.5,
      }),
    );
    expect(large.alreadyEfficient).toBe(false);
    expect(large.highSavingsFlag).toBe(true);
    expect(large.savingsCents.total).toBeGreaterThan(100_000);
  });

  it("handles zero requests cleanly", () => {
    const result = optimizeLine(makeLine({ requestsPerMonth: 0 }));
    expect(result.currentCostCents).toBe(0);
    expect(result.optimisedCostCents).toBe(0);
    expect(result.savingsCents.total).toBe(0);
    expect(result.alreadyEfficient).toBe(true);
    expect(result.highSavingsFlag).toBe(false);
    expect(result.strategyChosen).toBe("none");
  });

  it("does NOT double-count levers compared to naively summing independent savings", () => {
    const line = makeLine({
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 100_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 1_000,
      taskType: "rag_qa",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.8,
      batchableShare: 0.7,
    });

    const engineResult = optimizeLine(line);
    const current = getModelById(line.modelId)!;
    const baseline =
      (line.requestsPerMonth * line.avgInputTokens * current.inputPer1M +
        line.requestsPerMonth * line.avgOutputTokens * current.outputPer1M) /
      1_000_000;

    // Naive independent sum of each lever against the ORIGINAL baseline
    const recommended = getModelById(engineResult.recommendedModelId)!;
    const recommendedBaseline =
      (line.requestsPerMonth * line.avgInputTokens * recommended.inputPer1M +
        line.requestsPerMonth * line.avgOutputTokens * recommended.outputPer1M) /
      1_000_000;

    const naiveDowngradeSaving = Math.max(0, baseline - recommendedBaseline);
    const naiveBatchSaving = baseline * line.batchableShare * 0.5;
    const naiveCacheSaving =
      current.caching !== "none"
        ? ((line.requestsPerMonth * line.avgInputTokens * line.repeatedPrefixShare) /
            1_000_000) *
          (current.inputPer1M - current.caching.readPer1M)
        : 0;
    const naiveCommitmentSaving = baseline * COMMITTED_CAPACITY_DISCOUNT;

    const naiveTotalSavings =
      naiveDowngradeSaving +
      naiveBatchSaving +
      naiveCacheSaving +
      naiveCommitmentSaving;

    // Naive sum typically even exceeds 100% of the bill!
    expect(naiveTotalSavings).toBeGreaterThan(baseline);
    expect(engineResult.savings.total).toBeLessThanOrEqual(engineResult.currentCost);
    expect(engineResult.savings.total).toBeLessThan(naiveTotalSavings);
  });

  it("handles repeatedPrefixShare 0, repeatedPrefixShare 1, and minPrefixTokens cutoff", () => {
    const prefixZero = optimizeLine(
      makeLine({
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        taskType: "agentic",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixShare: 0,
        batchableShare: 0,
      }),
    );
    expect(prefixZero.savingsCents.caching).toBe(0);
    expect(prefixZero.cachingApplied).toBe(false);

    const prefixFull = optimizeLine(
      makeLine({
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        taskType: "agentic",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixShare: 1,
        batchableShare: 0,
      }),
    );
    expect(prefixFull.savingsCents.caching).toBeGreaterThan(0);
    expect(prefixFull.cachingApplied).toBe(true);

    // Below Gemini 4 Carbon's 4,096-token implicit caching minimum:
    // Carbon (90% routed primary) skips caching; only the 10% Flash-Lite slice caches.
    const belowMin = optimizeLine(
      makeLine({
        provider: "google",
        modelId: "gemini-4-carbon",
        taskType: "agentic",
        qualityRequirement: "must_stay_frontier",
        avgInputTokens: 1_000,
        repeatedPrefixShare: 0.5, // 500 tokens < 4,096 minimum
        batchableShare: 0,
      }),
    );
    expect(belowMin.recommendedModelId).toBe("gemini-4-carbon");
    expect(belowMin.cachingNote).toMatch(/4096-token minimum/i);
    // Carbon alone at 500 tokens/req * 100k * 0.9 = 45M tokens would save >$160/mo;
    // because it is below 4,096 tokens, total caching savings are tiny (<$5/mo, Flash-Lite slice only).
    expect(belowMin.savingsCents.caching).toBeLessThan(500);
  });

  it("respects Groq non-stacking batch vs caching and DeepSeek missing Batch API", () => {
    // Groq GPT-OSS 20B with 100% batch: batch applies, caching does NOT stack
    const groqBatch = optimizeLine(
      makeLine({
        provider: "groq",
        modelId: "openai/gpt-oss-20b",
        requestsPerMonth: 1_000_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 200,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0.8,
        batchableShare: 1.0,
      }),
    );
    expect(groqBatch.batchApplied).toBe(true);
    expect(groqBatch.savingsCents.batch).toBeGreaterThan(0);
    expect(groqBatch.cachingApplied).toBe(false);
    expect(groqBatch.savingsCents.caching).toBe(0);

    // DeepSeek V4 Pro is the cheapest Tier 1 model for code_generation, so it stays on DeepSeek
    // (routing 25% to DeepSeek Flash). Neither DeepSeek model has a native Batch API.
    const deepseek = optimizeLine(
      makeLine({
        provider: "deepseek",
        modelId: "deepseek-v4-pro",
        requestsPerMonth: 100_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 500,
        taskType: "code_generation",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixShare: 0.5,
        batchableShare: 1.0,
      }),
    );
    expect(deepseek.recommendedModelId).toBe("deepseek-v4-pro");
    expect(deepseek.batchApplied).toBe(false);
    expect(deepseek.savingsCents.batch).toBe(0);
    expect(deepseek.batchNote).toMatch(/no native Batch API/i);
  });

  it("verifies qwen/qwen3.8-27b supports Groq Batch API (50% off) with no prompt caching", () => {
    const qwen = getModelById("qwen/qwen3.8-27b");
    expect(qwen).toBeDefined();
    expect(qwen?.caching).toBe("none");
    expect(qwen?.batch).not.toBe("none");
    if (qwen && qwen.batch !== "none") {
      expect(qwen.batch.discountRate).toBe(0.5);
      expect(qwen.batch.stacksWithCaching).toBe(false);
    }
  });

  it("throws a clear error on an unknown model id", () => {
    expect(() => optimizeLine(makeLine({ modelId: "does-not-exist-99" }))).toThrow(
      /Unknown model id/i,
    );
  });

  it("returns top 3 options with price, quality tier, and trade-off", () => {
    const result = optimizeLine(makeLine());
    expect(result.topOptions).toHaveLength(3);
    for (const opt of result.topOptions) {
      expect(opt.monthlyOptimisedCost).toBeGreaterThanOrEqual(0);
      expect([1, 2, 3]).toContain(opt.qualityTier);
      expect(opt.tradeOff.length).toBeGreaterThan(0);
    }
  });
});
