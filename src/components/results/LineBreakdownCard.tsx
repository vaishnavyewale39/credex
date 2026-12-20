"use client";

import type { LineResult } from "@/lib/engine";
import { formatUsd } from "@/lib/report/viewModel";

export function LineBreakdownCard({ line }: { line: LineResult }) {
  const levers = [
    { label: "Model strategy", cents: line.savingsCents.modelStrategy, dollars: line.savings.modelStrategy },
    { label: "Batch", cents: line.savingsCents.batch, dollars: line.savings.batch },
    { label: "Caching", cents: line.savingsCents.caching, dollars: line.savings.caching },
    { label: "Meterline 20%", cents: line.savingsCents.committedCapacity, dollars: line.savings.committedCapacity },
  ].filter((l) => l.cents > 0);

  const strategySummary =
    line.strategyChosen === "downgrade"
      ? `Switch ${line.currentModelName} → ${line.recommendedModelName}`
      : line.strategyChosen === "routing" && line.routingSplit
        ? `Route ${Math.round(line.routingSplit.smallShare * 100)}% to ${line.routingSplit.smallModelId}, keep ${Math.round(line.routingSplit.primaryShare * 100)}% on ${line.currentModelName}`
        : `Keep ${line.currentModelName}`;

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            {line.label}
          </h3>
          <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-400">
            {strategySummary}
          </p>
        </div>
        <div className="text-right tabular-nums">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">
            {formatUsd(line.currentCost)} → {formatUsd(line.optimisedCost)} / mo
          </p>
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Saves {formatUsd(line.savings.total)} / mo
          </p>
        </div>
      </div>

      <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">
        {line.reason}
      </p>

      {levers.length > 0 && (
        <ul
          aria-label={`Contributing levers for ${line.label}`}
          className="mt-3 flex flex-wrap gap-2"
        >
          {levers.map((l) => (
            <li
              key={l.label}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {l.label}: {formatUsd(l.dollars)}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
        <p>Batch: {line.batchNote}</p>
        <p>Caching: {line.cachingNote}</p>
      </div>
    </article>
  );
}
