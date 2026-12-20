import { DATE_CHECKED } from "@/lib/data/models";
import {
  ALREADY_EFFICIENT_THRESHOLD_CENTS,
  ENGINE_VERSION,
  HIGH_SAVINGS_THRESHOLD_CENTS,
  optimizeWorkload,
  type OptimizationResult,
} from "@/lib/engine";
import type { WorkloadLine } from "@/lib/schemas/workload";
import { REPORT_SCHEMA_VERSION, type Report } from "@/lib/report/types";

export type MessagingVariant = "low" | "neutral" | "high";

export interface LeverChartItem {
  key: "modelStrategy" | "batch" | "caching" | "committedCapacity";
  step: number;
  label: string;
  shortLabel: string;
  amountCents: number;
  amountDollars: number;
  shareOfSavingsPercent: number;
  color: string;
}

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatUsd(dollars: number): string {
  return usdFormatter.format(Number.isFinite(dollars) ? dollars : 0);
}

export function formatPercent(percent: number): string {
  const safe = Number.isFinite(percent) ? percent : 0;
  return `${safe.toFixed(1)}%`;
}

export function computeSavingsPercent(
  currentCostCents: number,
  totalSavingsCents: number,
): number {
  if (currentCostCents <= 0) return 0;
  return Number(((totalSavingsCents / currentCostCents) * 100).toFixed(1));
}

/**
 * Select honest messaging variant strictly from engine thresholds:
 * - "low" when monthly savings < $50.00 (4,999 cents or below) or alreadyEfficient is true
 * - "high" when monthly savings > $1,000.00 (100,001 cents or above)
 * - "neutral" for [$50.00, $1,000.00] inclusive
 */
export function selectMessagingVariant(
  monthlySavingsDollars: number,
  alreadyEfficientFlag?: boolean,
): MessagingVariant {
  const cents = Math.round(monthlySavingsDollars * 100);
  if (alreadyEfficientFlag === true || cents < ALREADY_EFFICIENT_THRESHOLD_CENTS) {
    return "low";
  }
  if (cents > HIGH_SAVINGS_THRESHOLD_CENTS) {
    return "high";
  }
  return "neutral";
}

/**
 * Build ordered lever chart data from engine totals.
 * Sum of `amountCents` across all items ALWAYS equals `output.monthly.savingsCents.total`.
 */
export function buildLeverChartData(output: OptimizationResult): LeverChartItem[] {
  const { savingsCents } = output.monthly;
  const total = savingsCents.total;

  const pct = (cents: number): number =>
    total > 0 ? Number(((cents / total) * 100).toFixed(1)) : 0;

  return [
    {
      key: "modelStrategy",
      step: 1,
      label: "Model strategy (downgrade or routing)",
      shortLabel: "Model strategy",
      amountCents: savingsCents.modelStrategy,
      amountDollars: Number((savingsCents.modelStrategy / 100).toFixed(2)),
      shareOfSavingsPercent: pct(savingsCents.modelStrategy),
      color: "#0072B2", // Okabe-Ito blue
    },
    {
      key: "batch",
      step: 2,
      label: "Batch API pricing",
      shortLabel: "Batch pricing",
      amountCents: savingsCents.batch,
      amountDollars: Number((savingsCents.batch / 100).toFixed(2)),
      shareOfSavingsPercent: pct(savingsCents.batch),
      color: "#E69F00", // Okabe-Ito orange
    },
    {
      key: "caching",
      step: 3,
      label: "Prompt caching (on final model mix)",
      shortLabel: "Prompt caching",
      amountCents: savingsCents.caching,
      amountDollars: Number((savingsCents.caching / 100).toFixed(2)),
      shareOfSavingsPercent: pct(savingsCents.caching),
      color: "#009E73", // Okabe-Ito bluish green
    },
    {
      key: "committedCapacity",
      step: 4,
      label: "Meterline 20% committed capacity (last)",
      shortLabel: "Meterline 20%",
      amountCents: savingsCents.committedCapacity,
      amountDollars: Number((savingsCents.committedCapacity / 100).toFixed(2)),
      shareOfSavingsPercent: pct(savingsCents.committedCapacity),
      color: "#CC79A7", // Okabe-Ito reddish purple
    },
  ];
}

export function buildReport(
  inputLines: WorkloadLine[],
  createdAt: string = new Date().toISOString(),
): Report | null {
  if (inputLines.length === 0) {
    return null;
  }
  const output = optimizeWorkload(inputLines);
  return {
    version: REPORT_SCHEMA_VERSION,
    engineVersion: ENGINE_VERSION,
    pricesCheckedAt: DATE_CHECKED,
    createdAt,
    inputLines,
    output,
  };
}
