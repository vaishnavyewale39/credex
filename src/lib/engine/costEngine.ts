/**
 * Meterline deterministic LLM cost engine.
 * Pure functions only — NO React, NO DOM, NO network imports.
 *
 * Lever order (mirrored in ARCHITECTURE.md):
 * 1. Baseline monthly cost from published short-context per-token list prices.
 * 2. Model strategy — mutually exclusive (NOT stacked):
 *      (a) Downgrade to the cheapest model across all providers whose quality tier
 *          for `taskType` meets `qualityRequirement`.
 *      (b) Routing: send an assumed task-dependent share of easy requests to the
 *          current provider's smallest model, keeping the rest on the current model.
 *    We pick whichever yields the lower list-price monthly cost.
 * 3. Batch pricing on `batchableShare` of the resulting model mix from step 2,
 *    using each model's real `batch` rule ("none" yields $0 savings).
 * 4. Prompt caching on `repeatedPrefixShare` of input tokens, computed ONLY on the
 *    model(s) the user actually ends up on after step 2 (never on a replaced model),
 *    using each model's real read/write pricing and honoring `minPrefixTokens` and
 *    `batch.stacksWithCaching`. Cache-write overhead is accounted for honestly via
 *    `assumedWriteFraction`; if caching would increase cost, it is not applied.
 * 5. Meterline committed capacity: flat 20% off the already-reduced list-equivalent
 *    monthly cost, applied LAST. Assumption: the 20% discount applies only to spend
 *    remaining after technical optimizations, preventing inflated savings claims.
 *
 * All stage totals are rounded to integer cents and lever savings are computed as
 * consecutive differences so `modelStrategy + batch + caching + committedCapacity`
 * ALWAYS equals `totalSavings` exactly (zero double-counting, zero drift).
 */

import {
  MODELS,
  PROVIDERS,
  getModelById,
  type ModelSpec,
} from "@/lib/data/models";
import {
  MAX_ALLOWED_TIER,
  ROUTING_SPLIT_BY_TASK,
  getModelTier,
  getTierLabel,
  type QualityTier,
  type TaskType,
} from "@/lib/data/tiers";
import type { WorkloadLine } from "@/lib/schemas/workload";

export const ENGINE_VERSION = "1.0.0";
export const COMMITTED_CAPACITY_DISCOUNT = 0.2;
export const ALREADY_EFFICIENT_THRESHOLD_CENTS = 5_000; // $50.00 / month
export const HIGH_SAVINGS_THRESHOLD_CENTS = 100_000; // $1,000.00 / month

export type ModelStrategyKind = "none" | "downgrade" | "routing";

export interface ModelMixSlice {
  model: ModelSpec;
  share: number;
}

export interface LeverSavingsCents {
  modelStrategy: number;
  batch: number;
  caching: number;
  committedCapacity: number;
  total: number;
}

export interface LeverSavingsDollars {
  modelStrategy: number;
  batch: number;
  caching: number;
  committedCapacity: number;
  total: number;
}

export interface ModelOption {
  modelId: string;
  displayName: string;
  provider: ModelSpec["provider"];
  providerName: string;
  qualityTier: QualityTier;
  tierLabel: string;
  /** List-price monthly cost (USD) for this line's token volume on this model (before batch/cache/commitment). */
  monthlyListCost: number;
  monthlyListCostCents: number;
  /** Fully optimized monthly cost (USD) on this model alone (batch + cache + Meterline 20%). */
  monthlyOptimisedCost: number;
  monthlyOptimisedCostCents: number;
  meetsRequirement: boolean;
  tradeOff: string;
}

export interface LineResult {
  lineId: string;
  label: string;
  currentModelId: string;
  currentModelName: string;
  recommendedModelId: string;
  recommendedModelName: string;
  strategyChosen: ModelStrategyKind;
  routingSplit: {
    primaryModelId: string;
    primaryShare: number;
    smallModelId: string;
    smallShare: number;
    rationale: string;
  } | null;
  currentCostCents: number;
  currentCost: number;
  optimisedCostCents: number;
  optimisedCost: number;
  savingsCents: LeverSavingsCents;
  savings: LeverSavingsDollars;
  /** Flagged when savings are strictly under $50/month. */
  alreadyEfficient: boolean;
  /** Flagged when savings exceed $1,000/month. */
  highSavingsFlag: boolean;
  cachingApplied: boolean;
  cachingNote: string;
  batchApplied: boolean;
  batchNote: string;
  topOptions: ModelOption[];
  reason: string;
}

export interface TotalsSummary {
  currentCostCents: number;
  currentCost: number;
  optimisedCostCents: number;
  optimisedCost: number;
  savingsCents: LeverSavingsCents;
  savings: LeverSavingsDollars;
  savingsPercent: number;
}

export interface OptimizationResult {
  lines: LineResult[];
  monthly: TotalsSummary;
  annual: TotalsSummary;
  alreadyEfficient: boolean;
  highSavingsFlag: boolean;
  assumptions: {
    committedCapacityDiscount: number;
    committedCapacityNote: string;
    routingSplits: typeof ROUTING_SPLIT_BY_TASK;
  };
}

function centsToDollars(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

function dollarsToCents(dollars: number): number {
  return Math.round(dollars * 100);
}

/**
 * Exact raw monthly USD cost (floating point) for a model at standard list prices.
 */
function rawListMonthlyCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): number {
  if (requestsPerMonth <= 0) return 0;
  const inputTokensM = (requestsPerMonth * avgInputTokens) / 1_000_000;
  const outputTokensM = (requestsPerMonth * avgOutputTokens) / 1_000_000;
  return inputTokensM * model.inputPer1M + outputTokensM * model.outputPer1M;
}

/**
 * Compute raw monthly USD cost for a single model slice after batch pricing (optional)
 * and prompt caching (optional), honoring `minPrefixTokens`, `writePer1M`, and
 * `batch.stacksWithCaching`.
 */
function computeSliceCostStages(
  model: ModelSpec,
  requests: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  batchableShare: number,
  repeatedPrefixShare: number,
): {
  listCost: number;
  afterBatchCost: number;
  afterCacheCost: number;
  batchApplied: boolean;
  cachingApplied: boolean;
  cachingNote: string;
  batchNote: string;
} {
  const listCost = rawListMonthlyCost(
    model,
    requests,
    avgInputTokens,
    avgOutputTokens,
  );
  if (requests <= 0 || listCost === 0) {
    return {
      listCost: 0,
      afterBatchCost: 0,
      afterCacheCost: 0,
      batchApplied: false,
      cachingApplied: false,
      cachingNote: "No requests.",
      batchNote: "No requests.",
    };
  }

  const clampedBatch = Math.max(0, Math.min(1, batchableShare));
  const clampedPrefix = Math.max(0, Math.min(1, repeatedPrefixShare));

  // Step 3: Batch pricing
  const batchRule = model.batch === "none" ? null : model.batch;
  const batchMultiplier = batchRule ? 1 - batchRule.discountRate : 1;
  const batchCostUnstacked = listCost * clampedBatch * batchMultiplier;
  const realtimeCostBase = listCost * (1 - clampedBatch);
  const afterBatchCost =
    batchRule && clampedBatch > 0
      ? batchCostUnstacked + realtimeCostBase
      : listCost;

  const batchApplied = batchRule !== null && clampedBatch > 0 && afterBatchCost < listCost;
  const batchNote = !batchRule
    ? `${model.displayName} has no native Batch API.`
    : clampedBatch === 0
      ? "No batchable share specified."
      : `${Math.round(clampedBatch * 100)}% of requests eligible for ${Math.round(batchRule.discountRate * 100)}% batch discount.`;

  // Step 4: Prompt caching on this exact model
  if (model.caching === "none") {
    return {
      listCost,
      afterBatchCost,
      afterCacheCost: afterBatchCost,
      batchApplied,
      cachingApplied: false,
      cachingNote: `${model.displayName} does not support prompt caching.`,
      batchNote,
    };
  }

  if (clampedPrefix === 0) {
    return {
      listCost,
      afterBatchCost,
      afterCacheCost: afterBatchCost,
      batchApplied,
      cachingApplied: false,
      cachingNote: "No repeated prefix share specified.",
      batchNote,
    };
  }

  const prefixTokensPerReq = avgInputTokens * clampedPrefix;
  if (
    model.caching.minPrefixTokens !== undefined &&
    prefixTokensPerReq < model.caching.minPrefixTokens
  ) {
    return {
      listCost,
      afterBatchCost,
      afterCacheCost: afterBatchCost,
      batchApplied,
      cachingApplied: false,
      cachingNote: `Repeated prefix (~${Math.round(prefixTokensPerReq)} tokens) is below ${model.displayName}'s ${model.caching.minPrefixTokens}-token minimum.`,
      batchNote,
    };
  }

  const inputTokensM = (requests * avgInputTokens) / 1_000_000;
  const prefixTokensM = inputTokensM * clampedPrefix;
  const writePrice = model.caching.writePer1M ?? model.inputPer1M;
  const writeFrac = model.caching.assumedWriteFraction;
  const readFrac = 1 - writeFrac;

  // Net input cost delta per 1M cached-eligible prefix tokens at standard rates
  const standardPrefixCost = prefixTokensM * model.inputPer1M;
  const cachedPrefixCost =
    prefixTokensM * (readFrac * model.caching.readPer1M + writeFrac * writePrice);
  const rawCacheDelta = cachedPrefixCost - standardPrefixCost; // negative = savings

  // Respect whether batch requests can also take advantage of prompt caching
  let applicableFraction = 1;
  if (batchRule && clampedBatch > 0 && !batchRule.stacksWithCaching) {
    applicableFraction = 1 - clampedBatch;
  }

  // Within the applicable share, if batch stacks with caching, batch discount multiplies cache delta too
  const effectiveBatchShare =
    batchRule && batchRule.stacksWithCaching ? clampedBatch : 0;
  const realtimeShareOfApplicable = applicableFraction - effectiveBatchShare;
  const weightedMultiplier =
    Math.max(0, realtimeShareOfApplicable) +
    effectiveBatchShare * batchMultiplier;

  const adjustedCacheDelta = rawCacheDelta * weightedMultiplier;

  // Honesty rule: if cache write overhead makes caching more expensive, do not enable it.
  if (adjustedCacheDelta >= 0 || applicableFraction === 0) {
    const reason =
      applicableFraction === 0
        ? `Batch API on ${model.displayName} does not stack with prompt caching, and 100% of requests are batched.`
        : `Cache write overhead cancels read savings on ${model.displayName}.`;
    return {
      listCost,
      afterBatchCost,
      afterCacheCost: afterBatchCost,
      batchApplied,
      cachingApplied: false,
      cachingNote: reason,
      batchNote,
    };
  }

  const afterCacheCost = Math.max(0, afterBatchCost + adjustedCacheDelta);
  const stackNote =
    batchRule && clampedBatch > 0 && !batchRule.stacksWithCaching
      ? ` Applied only to the ${Math.round((1 - clampedBatch) * 100)}% non-batch share because ${model.displayName} batch does not stack with caching.`
      : "";

  return {
    listCost,
    afterBatchCost,
    afterCacheCost,
    batchApplied,
    cachingApplied: true,
    cachingNote: `Applied to ${Math.round(clampedPrefix * 100)}% prefix (${Math.round(readFrac * 100)}% reads @ $${model.caching.readPer1M}/1M, ${Math.round(writeFrac * 100)}% writes @ $${writePrice}/1M).${stackNote}`,
    batchNote,
  };
}

function buildTradeOffText(
  candidate: ModelSpec,
  currentModel: ModelSpec,
  candidateTier: QualityTier,
  currentTier: QualityTier,
  candidateListCost: number,
  currentListCost: number,
): string {
  if (candidate.id === currentModel.id) {
    return "Your current baseline model (no migration effort).";
  }
  const costDeltaPct =
    currentListCost > 0
      ? Math.round(((candidateListCost - currentListCost) / currentListCost) * 100)
      : 0;
  const costPhrase =
    costDeltaPct < 0
      ? `${Math.abs(costDeltaPct)}% cheaper list price`
      : costDeltaPct > 0
        ? `${costDeltaPct}% higher list price`
        : "same list price";
  const qualityPhrase =
    candidateTier === currentTier
      ? "same quality tier"
      : candidateTier < currentTier
        ? `higher quality tier (${getTierLabel(candidateTier)})`
        : `lower quality tier (${getTierLabel(candidateTier)}) — verify evals before switching`;
  return `${costPhrase}, ${qualityPhrase}.`;
}

function buildTopOptions(
  line: WorkloadLine,
  currentModel: ModelSpec,
  maxAllowedTier: QualityTier,
  currentListCost: number,
): ModelOption[] {
  const currentTier = getModelTier(currentModel.id, line.taskType);

  const options: ModelOption[] = MODELS.map((candidate) => {
    const tier = getModelTier(candidate.id, line.taskType);
    const stages = computeSliceCostStages(
      candidate,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens,
      line.batchableShare,
      line.repeatedPrefixShare,
    );
    const optimisedDollars = stages.afterCacheCost * (1 - COMMITTED_CAPACITY_DISCOUNT);
    const listCents = dollarsToCents(stages.listCost);
    const optCents = dollarsToCents(optimisedDollars);

    return {
      modelId: candidate.id,
      displayName: candidate.displayName,
      provider: candidate.provider,
      providerName: PROVIDERS[candidate.provider].displayName,
      qualityTier: tier,
      tierLabel: getTierLabel(tier),
      monthlyListCost: centsToDollars(listCents),
      monthlyListCostCents: listCents,
      monthlyOptimisedCost: centsToDollars(optCents),
      monthlyOptimisedCostCents: optCents,
      meetsRequirement: tier <= maxAllowedTier,
      tradeOff: buildTradeOffText(
        candidate,
        currentModel,
        tier,
        currentTier,
        stages.listCost,
        currentListCost,
      ),
    };
  });

  // Prefer models that meet the quality requirement, sorted cheapest optimised first.
  const eligible = options
    .filter((o) => o.meetsRequirement)
    .sort((a, b) => a.monthlyOptimisedCostCents - b.monthlyOptimisedCostCents);

  if (eligible.length >= 3) {
    return eligible.slice(0, 3);
  }

  const fallback = options
    .filter((o) => !o.meetsRequirement)
    .sort((a, b) => a.monthlyOptimisedCostCents - b.monthlyOptimisedCostCents);

  return [...eligible, ...fallback].slice(0, 3);
}

function buildReasonSentence(
  currentModel: ModelSpec,
  strategyChosen: ModelStrategyKind,
  recommendedModel: ModelSpec,
  routingSmallModel: ModelSpec | null,
  taskType: TaskType,
  batchApplied: boolean,
  cachingApplied: boolean,
  totalSavingsDollars: number,
  alreadyEfficient: boolean,
): string {
  if (totalSavingsDollars <= 0) {
    return `No cost reductions applied on ${currentModel.displayName} for the current workload parameters.`;
  }

  const parts: string[] = [];
  if (strategyChosen === "downgrade") {
    parts.push(`switching to ${recommendedModel.displayName}`);
  } else if (strategyChosen === "routing" && routingSmallModel) {
    const pct = Math.round(ROUTING_SPLIT_BY_TASK[taskType].smallModelShare * 100);
    parts.push(`routing ~${pct}% of easy requests to ${routingSmallModel.displayName}`);
  } else {
    parts.push(`staying on ${currentModel.displayName}`);
  }

  if (batchApplied) parts.push("batch pricing");
  if (cachingApplied) parts.push("prompt caching");
  parts.push("Meterline's 20% committed capacity discount");

  const joined =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;

  if (alreadyEfficient) {
    return `This line is already close to efficient; ${joined} trims $${totalSavingsDollars.toFixed(2)}/month.`;
  }
  return `Combining ${joined} saves $${totalSavingsDollars.toFixed(2)}/month without sacrificing your quality requirement.`;
}

function makeTotalsSummary(
  currentCostCents: number,
  optimisedCostCents: number,
  modelStrategyCents: number,
  batchCents: number,
  cachingCents: number,
  committedCapacityCents: number,
): TotalsSummary {
  const totalSavingsCents =
    modelStrategyCents + batchCents + cachingCents + committedCapacityCents;
  const savingsPercent =
    currentCostCents > 0
      ? Number(((totalSavingsCents / currentCostCents) * 100).toFixed(1))
      : 0;

  return {
    currentCostCents,
    currentCost: centsToDollars(currentCostCents),
    optimisedCostCents,
    optimisedCost: centsToDollars(optimisedCostCents),
    savingsCents: {
      modelStrategy: modelStrategyCents,
      batch: batchCents,
      caching: cachingCents,
      committedCapacity: committedCapacityCents,
      total: totalSavingsCents,
    },
    savings: {
      modelStrategy: centsToDollars(modelStrategyCents),
      batch: centsToDollars(batchCents),
      caching: centsToDollars(cachingCents),
      committedCapacity: centsToDollars(committedCapacityCents),
      total: centsToDollars(totalSavingsCents),
    },
    savingsPercent,
  };
}

/**
 * Evaluate a single workload line through the 5-stage deterministic cost engine.
 * Throws if `line.modelId` is unknown.
 */
export function optimizeLine(line: WorkloadLine): LineResult {
  const currentModel = getModelById(line.modelId);
  if (!currentModel) {
    throw new Error(`Unknown model id: "${line.modelId}"`);
  }

  const label = line.label?.trim() || `${currentModel.displayName} (${line.taskType})`;
  const maxAllowedTier = MAX_ALLOWED_TIER[line.qualityRequirement];

  // Zero-request fast path
  if (line.requestsPerMonth <= 0) {
    return {
      lineId: line.id,
      label,
      currentModelId: currentModel.id,
      currentModelName: currentModel.displayName,
      recommendedModelId: currentModel.id,
      recommendedModelName: currentModel.displayName,
      strategyChosen: "none",
      routingSplit: null,
      currentCostCents: 0,
      currentCost: 0,
      optimisedCostCents: 0,
      optimisedCost: 0,
      savingsCents: {
        modelStrategy: 0,
        batch: 0,
        caching: 0,
        committedCapacity: 0,
        total: 0,
      },
      savings: {
        modelStrategy: 0,
        batch: 0,
        caching: 0,
        committedCapacity: 0,
        total: 0,
      },
      alreadyEfficient: true,
      highSavingsFlag: false,
      cachingApplied: false,
      cachingNote: "Zero requests — no caching savings.",
      batchApplied: false,
      batchNote: "Zero requests — no batch savings.",
      topOptions: buildTopOptions(line, currentModel, maxAllowedTier, 0),
      reason: "No monthly requests were entered for this line, so estimated cost and savings are $0.00.",
    };
  }

  // Stage 1: Current baseline cost
  const baselineRaw = rawListMonthlyCost(
    currentModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  );
  const currentCostCents = dollarsToCents(baselineRaw);

  // Stage 2: Mutually exclusive model strategy — downgrade OR routing (never stacked)
  // (a) Downgrade: cheapest model meeting quality tier at list price
  const eligibleModels = MODELS.filter(
    (m) => getModelTier(m.id, line.taskType) <= maxAllowedTier,
  ).sort(
    (a, b) =>
      rawListMonthlyCost(a, line.requestsPerMonth, line.avgInputTokens, line.avgOutputTokens) -
      rawListMonthlyCost(b, line.requestsPerMonth, line.avgInputTokens, line.avgOutputTokens),
  );
  const cheapestEligible = eligibleModels[0];
  const downgradeRaw = cheapestEligible
    ? rawListMonthlyCost(
        cheapestEligible,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
      )
    : baselineRaw;

  // (b) Routing: split between current model and provider's small model
  const providerInfo = PROVIDERS[currentModel.provider];
  const smallModel = getModelById(providerInfo.routingSmallModelId);
  const routingConfig = ROUTING_SPLIT_BY_TASK[line.taskType];
  const canRoute =
    smallModel !== undefined &&
    smallModel.id !== currentModel.id &&
    rawListMonthlyCost(
      smallModel,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens,
    ) < baselineRaw;

  const routingRaw = canRoute && smallModel
    ? rawListMonthlyCost(
        currentModel,
        line.requestsPerMonth * (1 - routingConfig.smallModelShare),
        line.avgInputTokens,
        line.avgOutputTokens,
      ) +
      rawListMonthlyCost(
        smallModel,
        line.requestsPerMonth * routingConfig.smallModelShare,
        line.avgInputTokens,
        line.avgOutputTokens,
      )
    : baselineRaw;

  let strategyChosen: ModelStrategyKind = "none";
  let modelMix: ModelMixSlice[] = [{ model: currentModel, share: 1 }];
  let recommendedModel: ModelSpec = currentModel;
  let routingSplit: LineResult["routingSplit"] = null;

  const bestDowngradeSaves =
    cheapestEligible !== undefined &&
    cheapestEligible.id !== currentModel.id &&
    downgradeRaw < baselineRaw;
  const routingSaves = canRoute && smallModel !== undefined && routingRaw < baselineRaw;

  if (bestDowngradeSaves && cheapestEligible && (!routingSaves || downgradeRaw <= routingRaw)) {
    strategyChosen = "downgrade";
    modelMix = [{ model: cheapestEligible, share: 1 }];
    recommendedModel = cheapestEligible;
  } else if (routingSaves && smallModel) {
    strategyChosen = "routing";
    modelMix = [
      { model: currentModel, share: 1 - routingConfig.smallModelShare },
      { model: smallModel, share: routingConfig.smallModelShare },
    ];
    recommendedModel = currentModel;
    routingSplit = {
      primaryModelId: currentModel.id,
      primaryShare: 1 - routingConfig.smallModelShare,
      smallModelId: smallModel.id,
      smallShare: routingConfig.smallModelShare,
      rationale: routingConfig.rationale,
    };
  }

  // Stages 3 & 4: Apply batch and caching on the RESULTING model mix (never on a replaced model)
  const sliceResults = modelMix.map((slice) =>
    computeSliceCostStages(
      slice.model,
      line.requestsPerMonth * slice.share,
      line.avgInputTokens,
      line.avgOutputTokens,
      line.batchableShare,
      line.repeatedPrefixShare,
    ),
  );

  const afterStrategyRaw = sliceResults.reduce((sum, s) => sum + s.listCost, 0);
  const afterBatchRaw = sliceResults.reduce((sum, s) => sum + s.afterBatchCost, 0);
  const afterCacheRaw = sliceResults.reduce((sum, s) => sum + s.afterCacheCost, 0);

  const afterStrategyCents = Math.min(currentCostCents, dollarsToCents(afterStrategyRaw));
  const afterBatchCents = Math.min(afterStrategyCents, dollarsToCents(afterBatchRaw));
  const afterCacheCents = Math.min(afterBatchCents, dollarsToCents(afterCacheRaw));

  // Stage 5: Meterline committed capacity — flat 20% off remaining spend, applied LAST
  const optimisedCostCents = Math.max(
    0,
    Math.round(afterCacheCents * (1 - COMMITTED_CAPACITY_DISCOUNT)),
  );

  // Consecutive differences guarantee exact sum === currentCostCents - optimisedCostCents
  const modelStrategySavingsCents = currentCostCents - afterStrategyCents;
  const batchSavingsCents = afterStrategyCents - afterBatchCents;
  const cachingSavingsCents = afterBatchCents - afterCacheCents;
  const committedCapacitySavingsCents = afterCacheCents - optimisedCostCents;
  const totalSavingsCents =
    modelStrategySavingsCents +
    batchSavingsCents +
    cachingSavingsCents +
    committedCapacitySavingsCents;

  const batchApplied = batchSavingsCents > 0;
  const cachingApplied = cachingSavingsCents > 0;

  const alreadyEfficient = totalSavingsCents < ALREADY_EFFICIENT_THRESHOLD_CENTS;
  const highSavingsFlag = totalSavingsCents > HIGH_SAVINGS_THRESHOLD_CENTS;

  const cachingNote = sliceResults.map((s) => s.cachingNote).join(" ");
  const batchNote = sliceResults.map((s) => s.batchNote).join(" ");

  return {
    lineId: line.id,
    label,
    currentModelId: currentModel.id,
    currentModelName: currentModel.displayName,
    recommendedModelId: recommendedModel.id,
    recommendedModelName: recommendedModel.displayName,
    strategyChosen,
    routingSplit,
    currentCostCents,
    currentCost: centsToDollars(currentCostCents),
    optimisedCostCents,
    optimisedCost: centsToDollars(optimisedCostCents),
    savingsCents: {
      modelStrategy: modelStrategySavingsCents,
      batch: batchSavingsCents,
      caching: cachingSavingsCents,
      committedCapacity: committedCapacitySavingsCents,
      total: totalSavingsCents,
    },
    savings: {
      modelStrategy: centsToDollars(modelStrategySavingsCents),
      batch: centsToDollars(batchSavingsCents),
      caching: centsToDollars(cachingSavingsCents),
      committedCapacity: centsToDollars(committedCapacitySavingsCents),
      total: centsToDollars(totalSavingsCents),
    },
    alreadyEfficient,
    highSavingsFlag,
    cachingApplied,
    cachingNote,
    batchApplied,
    batchNote,
    topOptions: buildTopOptions(line, currentModel, maxAllowedTier, baselineRaw),
    reason: buildReasonSentence(
      currentModel,
      strategyChosen,
      recommendedModel,
      smallModel ?? null,
      line.taskType,
      batchApplied,
      cachingApplied,
      centsToDollars(totalSavingsCents),
      alreadyEfficient,
    ),
  };
}

/**
 * Evaluate all workload lines and return monthly and annual summaries.
 */
export function optimizeWorkload(lines: WorkloadLine[]): OptimizationResult {
  const lineResults = lines.map((line) => optimizeLine(line));

  const currentCostCents = lineResults.reduce((sum, r) => sum + r.currentCostCents, 0);
  const optimisedCostCents = lineResults.reduce((sum, r) => sum + r.optimisedCostCents, 0);
  const modelStrategyCents = lineResults.reduce(
    (sum, r) => sum + r.savingsCents.modelStrategy,
    0,
  );
  const batchCents = lineResults.reduce((sum, r) => sum + r.savingsCents.batch, 0);
  const cachingCents = lineResults.reduce((sum, r) => sum + r.savingsCents.caching, 0);
  const committedCapacityCents = lineResults.reduce(
    (sum, r) => sum + r.savingsCents.committedCapacity,
    0,
  );

  const monthly = makeTotalsSummary(
    currentCostCents,
    optimisedCostCents,
    modelStrategyCents,
    batchCents,
    cachingCents,
    committedCapacityCents,
  );

  const annual = makeTotalsSummary(
    currentCostCents * 12,
    optimisedCostCents * 12,
    modelStrategyCents * 12,
    batchCents * 12,
    cachingCents * 12,
    committedCapacityCents * 12,
  );

  return {
    lines: lineResults,
    monthly,
    annual,
    alreadyEfficient: monthly.savingsCents.total < ALREADY_EFFICIENT_THRESHOLD_CENTS,
    highSavingsFlag: monthly.savingsCents.total > HIGH_SAVINGS_THRESHOLD_CENTS,
    assumptions: {
      committedCapacityDiscount: COMMITTED_CAPACITY_DISCOUNT,
      committedCapacityNote:
        "Meterline's flat 20% committed-capacity discount is applied LAST on the already-reduced list-equivalent monthly spend so savings are never overstated.",
      routingSplits: ROUTING_SPLIT_BY_TASK,
    },
  };
}
