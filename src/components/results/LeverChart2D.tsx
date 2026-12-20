"use client";

import type { OptimizationResult } from "@/lib/engine";
import { buildLeverChartData, formatUsd } from "@/lib/report/viewModel";

/**
 * Accessible 2D SVG lever breakdown chart + matching data table.
 * Uses a colour-blind-safe Okabe-Ito palette with direct labels and step numbers
 * so meaning never depends on colour alone.
 */
export function LeverChart2D({ output }: { output: OptimizationResult }) {
  const items = buildLeverChartData(output);
  const totalDollars = output.monthly.savings.total;
  const maxCents = Math.max(1, ...items.map((i) => i.amountCents));

  const ariaSummary = items
    .map((i) => `Step ${i.step} ${i.shortLabel}: ${formatUsd(i.amountDollars)} (${i.shareOfSavingsPercent}%)`)
    .join("; ");

  return (
    <section
      aria-labelledby="lever-chart-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2
            id="lever-chart-heading"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            Monthly savings by lever (in applied order)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Sequential attributions sum exactly to {formatUsd(totalDollars)}/month.
          </p>
        </div>
      </div>

      {/* 2D SVG Bar Chart */}
      <div className="mt-5">
        <svg
          role="img"
          aria-label={`Monthly savings breakdown totaling ${formatUsd(totalDollars)}. ${ariaSummary}`}
          viewBox="0 0 640 210"
          className="h-auto w-full"
        >
          {items.map((item, idx) => {
            const y = idx * 50 + 12;
            const barMaxWidth = 310;
            const barWidth =
              item.amountCents > 0
                ? Math.max(6, Math.round((item.amountCents / maxCents) * barMaxWidth))
                : 0;

            return (
              <g key={item.key} transform={`translate(0, ${y})`}>
                <text
                  x="0"
                  y="18"
                  fontSize="13"
                  fontWeight="600"
                  className="fill-slate-800 dark:fill-slate-200"
                >
                  {item.step}. {item.shortLabel}
                </text>

                {/* Track */}
                <rect
                  x="175"
                  y="4"
                  width={barMaxWidth}
                  height="20"
                  rx="4"
                  className="fill-slate-100 dark:fill-slate-800"
                />

                {/* Value bar */}
                {barWidth > 0 && (
                  <rect
                    x="175"
                    y="4"
                    width={barWidth}
                    height="20"
                    rx="4"
                    fill={item.color}
                  />
                )}

                {/* Direct numeric label */}
                <text
                  x="498"
                  y="19"
                  fontSize="13"
                  fontWeight="600"
                  className="fill-slate-900 dark:fill-slate-100"
                >
                  {formatUsd(item.amountDollars)} ({item.shareOfSavingsPercent}%)
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Accessible data table (also useful for quick copy/screen readers) */}
      <div className="mt-4 overflow-x-auto border-t border-slate-100 pt-4 dark:border-slate-800">
        <table className="w-full border-collapse text-left text-xs">
          <caption className="sr-only">
            Monthly savings by optimization lever
          </caption>
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <th scope="col" className="py-1.5 pr-4 font-semibold">Order</th>
              <th scope="col" className="py-1.5 pr-4 font-semibold">Lever</th>
              <th scope="col" className="py-1.5 pr-4 font-semibold">Monthly savings</th>
              <th scope="col" className="py-1.5 font-semibold">Share of savings</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((item) => (
              <tr key={item.key}>
                <td className="py-1.5 pr-4 font-mono text-slate-600 dark:text-slate-400">
                  {item.step}
                </td>
                <td className="py-1.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                  <span
                    aria-hidden="true"
                    className="mr-2 inline-block h-2.5 w-2.5 rounded-xs align-middle"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.label}
                </td>
                <td className="py-1.5 pr-4 font-mono text-slate-900 tabular-nums dark:text-slate-100">
                  {formatUsd(item.amountDollars)}
                </td>
                <td className="py-1.5 font-mono text-slate-600 tabular-nums dark:text-slate-400">
                  {item.shareOfSavingsPercent.toFixed(1)}%
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-slate-300 font-semibold dark:border-slate-700">
              <td className="py-2 pr-4" />
              <td className="py-2 pr-4 text-slate-900 dark:text-slate-100">Total monthly savings</td>
              <td className="py-2 pr-4 font-mono text-slate-900 tabular-nums dark:text-slate-100">
                {formatUsd(totalDollars)}
              </td>
              <td className="py-2 font-mono text-slate-900 tabular-nums dark:text-slate-100">
                {totalDollars > 0 ? "100.0%" : "0.0%"}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
