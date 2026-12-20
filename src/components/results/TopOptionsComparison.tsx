"use client";

import { getModelById } from "@/lib/data/models";
import type { LineResult } from "@/lib/engine";
import { formatUsd } from "@/lib/report/viewModel";

export function TopOptionsComparison({ line }: { line: LineResult }) {
  return (
    <section
      aria-labelledby={`top3-${line.lineId}`}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3
          id={`top3-${line.lineId}`}
          className="text-sm font-semibold text-slate-900 dark:text-slate-100"
        >
          Top 3 model options — {line.label}
        </h3>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Swipe horizontally on narrow screens
        </span>
      </div>

      {/* Desktop / scrollable table */}
      <div className="mt-3 hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <th scope="col" className="py-2 pr-4">Model</th>
              <th scope="col" className="py-2 pr-4">List $/1M (In / Out)</th>
              <th scope="col" className="py-2 pr-4">Quality tier</th>
              <th scope="col" className="py-2 pr-4">Est. monthly</th>
              <th scope="col" className="py-2">Trade-off</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {line.topOptions.map((opt) => {
              const spec = getModelById(opt.modelId);
              const isRecommended = opt.modelId === line.recommendedModelId;
              return (
                <tr
                  key={opt.modelId}
                  className={
                    isRecommended
                      ? "bg-emerald-50/60 dark:bg-emerald-950/30"
                      : undefined
                  }
                >
                  <td className="py-3 pr-4 align-top">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {opt.displayName}
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400">
                        {opt.providerName}
                      </span>
                      {isRecommended && (
                        <span className="rounded bg-emerald-700 px-1.5 py-0.5 font-semibold text-white">
                          Recommended
                        </span>
                      )}
                      <span
                        className={
                          opt.meetsRequirement
                            ? "rounded bg-slate-200 px-1.5 py-0.5 text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                            : "rounded bg-amber-100 px-1.5 py-0.5 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
                        }
                      >
                        {opt.meetsRequirement ? "Meets quality" : "Below target"}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 pr-4 align-top font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                    {spec ? `$${spec.inputPer1M} / $${spec.outputPer1M}` : "—"}
                  </td>
                  <td className="py-3 pr-4 align-top text-xs text-slate-700 dark:text-slate-300">
                    {opt.tierLabel}
                  </td>
                  <td className="py-3 pr-4 align-top font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                    {formatUsd(opt.monthlyOptimisedCost)}
                  </td>
                  <td className="py-3 align-top text-xs text-slate-600 dark:text-slate-300">
                    {opt.tradeOff}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile stacked cards */}
      <div className="mt-3 space-y-3 sm:hidden">
        {line.topOptions.map((opt) => {
          const spec = getModelById(opt.modelId);
          const isRecommended = opt.modelId === line.recommendedModelId;
          return (
            <div
              key={opt.modelId}
              className={`rounded-lg border p-3.5 text-xs ${
                isRecommended
                  ? "border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/30"
                  : "border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/40"
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {opt.displayName}
                </span>
                <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {formatUsd(opt.monthlyOptimisedCost)}/mo
                </span>
              </div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {isRecommended && (
                  <span className="rounded bg-emerald-700 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                    Recommended
                  </span>
                )}
                <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                  {opt.tierLabel}
                </span>
                <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                  {opt.meetsRequirement ? "Meets quality" : "Below target"}
                </span>
              </div>
              <p className="mt-2 font-mono text-slate-600 tabular-nums dark:text-slate-400">
                List: {spec ? `$${spec.inputPer1M} in / $${spec.outputPer1M} out per 1M` : "—"}
              </p>
              <p className="mt-1 text-slate-700 dark:text-slate-300">{opt.tradeOff}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
