"use client";

import type { OptimizationResult } from "@/lib/engine";

function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Temporary Day 2 plain calculation preview.
 * The full interactive results page, charts, and comparisons are planned for Day 3.
 */
export function CalculationPreview({ result }: { result: OptimizationResult }) {
  return (
    <section
      aria-labelledby="calc-preview-heading"
      className="rounded-lg border border-neutral-300 bg-white p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-neutral-200 pb-3">
        <h2
          id="calc-preview-heading"
          className="text-lg font-semibold text-neutral-900"
        >
          Cost calculation preview
        </h2>
        <span className="text-xs text-neutral-500">
          Temporary Day 2 view — full results page coming in Day 3
        </span>
      </div>

      {result.alreadyEfficient && (
        <p className="mt-4 rounded border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          Already efficient: total estimated savings are under $50.00/month.
        </p>
      )}
      {result.highSavingsFlag && (
        <p className="mt-4 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          High estimated savings (&gt; $1,000.00/month). Sanity-check your token
          counts and quality requirements against real production traffic.
        </p>
      )}

      <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded border border-neutral-200 p-3">
          <dt className="text-xs font-medium text-neutral-600">Current (monthly)</dt>
          <dd className="mt-1 text-xl font-semibold text-neutral-900">
            {formatUsd(result.monthly.currentCost)}
          </dd>
          <dd className="text-xs text-neutral-500">
            {formatUsd(result.annual.currentCost)} / year
          </dd>
        </div>
        <div className="rounded border border-neutral-200 p-3">
          <dt className="text-xs font-medium text-neutral-600">Optimised (monthly)</dt>
          <dd className="mt-1 text-xl font-semibold text-neutral-900">
            {formatUsd(result.monthly.optimisedCost)}
          </dd>
          <dd className="text-xs text-neutral-500">
            {formatUsd(result.annual.optimisedCost)} / year
          </dd>
        </div>
        <div className="rounded border border-neutral-200 p-3">
          <dt className="text-xs font-medium text-neutral-600">
            Total savings ({result.monthly.savingsPercent}%)
          </dt>
          <dd className="mt-1 text-xl font-semibold text-emerald-800">
            {formatUsd(result.monthly.savings.total)} / mo
          </dd>
          <dd className="text-xs text-neutral-500">
            {formatUsd(result.annual.savings.total)} / year
          </dd>
        </div>
      </dl>

      <div className="mt-4 text-sm text-neutral-700">
        <h3 className="font-medium text-neutral-900">
          Monthly lever breakdown (non-double-counted)
        </h3>
        <ul className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
          <li>Model strategy (downgrade or routing): {formatUsd(result.monthly.savings.modelStrategy)}</li>
          <li>Batch pricing: {formatUsd(result.monthly.savings.batch)}</li>
          <li>Prompt caching: {formatUsd(result.monthly.savings.caching)}</li>
          <li>Meterline 20% commitment (last): {formatUsd(result.monthly.savings.committedCapacity)}</li>
        </ul>
      </div>

      <div className="mt-6 space-y-4">
        {result.lines.map((line) => (
          <div key={line.lineId} className="rounded border border-neutral-200 p-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-semibold text-neutral-900">{line.label}</h3>
              <span className="text-xs font-medium text-neutral-600">
                Strategy: {line.strategyChosen}
              </span>
            </div>
            <p className="mt-1 text-neutral-700">{line.reason}</p>
            <p className="mt-2 text-xs text-neutral-600">
              {formatUsd(line.currentCost)} → {formatUsd(line.optimisedCost)} / mo ·
              Recommended: <strong>{line.recommendedModelName}</strong>
              {line.routingSplit
                ? ` (${Math.round(line.routingSplit.primaryShare * 100)}% primary / ${Math.round(line.routingSplit.smallShare * 100)}% ${line.routingSplit.smallModelId})`
                : ""}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              Caching: {line.cachingNote}
            </p>
            <p className="mt-0.5 text-xs text-neutral-500">
              Batch: {line.batchNote}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
