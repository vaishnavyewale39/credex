import { describe, expect, it } from "vitest";
import {
  buildLeverChartData,
  buildReport,
  computeSavingsPercent,
  formatUsd,
  selectMessagingVariant,
} from "@/lib/report/viewModel";
import type { WorkloadLine } from "@/lib/schemas/workload";

const SAMPLE_LINES: WorkloadLine[] = [
  {
    id: "r1",
    label: "Support chat",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 100_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.6,
    batchableShare: 0.5,
  },
];

describe("Results view-model & formatting", () => {
  it("formats USD currency cleanly with Intl.NumberFormat", () => {
    expect(formatUsd(0)).toBe("$0.00");
    expect(formatUsd(1234.5)).toBe("$1,234.50");
    expect(formatUsd(49.99)).toBe("$49.99");
  });

  it("computes savings percentage safely including zero-baseline edge", () => {
    expect(computeSavingsPercent(0, 0)).toBe(0);
    expect(computeSavingsPercent(10_000, 2_500)).toBe(25);
    expect(computeSavingsPercent(30_000, 10_000)).toBe(33.3);
  });

  it("selects low / neutral / high messaging variants at exact $50 and $1,000 boundaries", () => {
    expect(selectMessagingVariant(49.99)).toBe("low");
    expect(selectMessagingVariant(50.0, false)).toBe("neutral");
    expect(selectMessagingVariant(50.0, true)).toBe("low");
    expect(selectMessagingVariant(1000.0)).toBe("neutral");
    expect(selectMessagingVariant(1000.01)).toBe("high");
  });

  it("ensures lever chart data sums exactly to total monthly savings", () => {
    const report = buildReport(SAMPLE_LINES, "2026-12-20T00:00:00.000Z");
    expect(report).not.toBeNull();
    if (!report) return;

    const chart = buildLeverChartData(report.output);
    expect(chart).toHaveLength(4);
    const sumCents = chart.reduce((acc, item) => acc + item.amountCents, 0);
    expect(sumCents).toBe(report.output.monthly.savingsCents.total);
  });

  it("returns null report for empty workload", () => {
    expect(buildReport([])).toBeNull();
  });

  it("orders top-3 model options cheapest-eligible first and marks no PII on Report", () => {
    const report = buildReport(SAMPLE_LINES, "2026-12-20T00:00:00.000Z");
    expect(report).not.toBeNull();
    if (!report) return;

    const top = report.output.lines[0]?.topOptions ?? [];
    expect(top).toHaveLength(3);
    expect(top[0]!.monthlyOptimisedCostCents).toBeLessThanOrEqual(
      top[1]!.monthlyOptimisedCostCents,
    );
    expect(top[1]!.monthlyOptimisedCostCents).toBeLessThanOrEqual(
      top[2]!.monthlyOptimisedCostCents,
    );
    expect("email" in report).toBe(false);
    expect("company" in report).toBe(false);
  });
});
