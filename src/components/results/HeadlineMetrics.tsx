"use client";

import { useEffect, useState } from "react";
import type { TotalsSummary } from "@/lib/engine";
import { formatPercent, formatUsd } from "@/lib/report/viewModel";

function useCountUp(target: number, durationMs = 450): number {
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || target <= 0) {
      setDisplay(target);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(target * eased);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        setDisplay(target);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);

  return display;
}

export function HeadlineMetrics({
  monthly,
  annual,
}: {
  monthly: TotalsSummary;
  annual: TotalsSummary;
}) {
  const animCurrent = useCountUp(monthly.currentCost);
  const animOptimised = useCountUp(monthly.optimisedCost);
  const animAnnualSavings = useCountUp(annual.savings.total);
  const animSavingsPct = useCountUp(monthly.savingsPercent);

  return (
    <section aria-labelledby="headline-metrics-heading">
      <h2 id="headline-metrics-heading" className="sr-only">
        Headline cost and savings summary
      </h2>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Current monthly spend
          </dt>
          <dd className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums sm:text-3xl dark:text-slate-50">
            {formatUsd(animCurrent)}
          </dd>
          <dd className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {formatUsd(annual.currentCost)} / year
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Optimised monthly spend
          </dt>
          <dd className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums sm:text-3xl dark:text-slate-50">
            {formatUsd(animOptimised)}
          </dd>
          <dd className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {formatUsd(annual.optimisedCost)} / year
          </dd>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-xs dark:border-emerald-900/60 dark:bg-emerald-950/40">
          <dt className="text-xs font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
            Annual savings
          </dt>
          <dd className="mt-2 font-mono text-2xl font-semibold tracking-tight text-emerald-900 tabular-nums sm:text-3xl dark:text-emerald-200">
            {formatUsd(animAnnualSavings)}
          </dd>
          <dd className="mt-1 text-xs text-emerald-800 tabular-nums dark:text-emerald-300">
            {formatUsd(monthly.savings.total)} / month
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total reduction
          </dt>
          <dd className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums sm:text-3xl dark:text-slate-50">
            {formatPercent(animSavingsPct)}
          </dd>
          <dd className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Deterministic, non-stacked
          </dd>
        </div>
      </dl>
    </section>
  );
}
