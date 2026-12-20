"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buildReport } from "@/lib/report/viewModel";
import type { Report } from "@/lib/report/types";
import { loadWorkloadState } from "@/lib/storage/workloadStorage";
import { HeadlineMetrics } from "@/components/results/HeadlineMetrics";
import { HonestCallout } from "@/components/results/HonestCallout";
import { HowCalculatedPanel } from "@/components/results/HowCalculatedPanel";
import { LeverChart2D } from "@/components/results/LeverChart2D";
import { LineBreakdownCard } from "@/components/results/LineBreakdownCard";
import { TopOptionsComparison } from "@/components/results/TopOptionsComparison";
import { ResultsThreeShowcase } from "@/components/three/DynamicThree";

export function ResultsView() {
  const [hydrated, setHydrated] = useState(false);
  const [report, setReport] = useState<Report | null>(null);

  useEffect(() => {
    const stored = loadWorkloadState();
    if (stored && stored.lines.length > 0) {
      setReport(buildReport(stored.lines, stored.confirmedAt ?? new Date().toISOString()));
    } else {
      setReport(null);
    }
    setHydrated(true);
  }, []);

  if (!hydrated) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        Loading your cost report…
      </div>
    );
  }

  if (!report) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          No workload calculated yet
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-300">
          Describe your LLM workload or fill in the manual form first, then
          click Calculate to generate your deterministic cost report.
        </p>
        <div className="mt-6">
          <Link
            href="/"
            className="inline-flex items-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            Go to workload form
          </Link>
        </div>
      </section>
    );
  }

  const { output } = report;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Engine v{report.engineVersion} · Prices checked {report.pricesCheckedAt}
        </p>
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            Edit workload
          </Link>
        </div>
      </div>

      <HeadlineMetrics monthly={output.monthly} annual={output.annual} />

      <HonestCallout
        monthlySavingsDollars={output.monthly.savings.total}
        alreadyEfficient={output.alreadyEfficient}
      />

      <LeverChart2D output={output} />

      <section aria-labelledby="line-breakdown-heading" className="space-y-4">
        <h2
          id="line-breakdown-heading"
          className="text-lg font-semibold text-slate-900 dark:text-slate-100"
        >
          Per-workload breakdown
        </h2>
        <div className="space-y-4">
          {output.lines.map((line) => (
            <LineBreakdownCard key={line.lineId} line={line} />
          ))}
        </div>
      </section>

      <section aria-labelledby="top-options-heading" className="space-y-4">
        <h2
          id="top-options-heading"
          className="text-lg font-semibold text-slate-900 dark:text-slate-100"
        >
          Top 3 model comparisons
        </h2>
        <div className="space-y-4">
          {output.lines.map((line) => (
            <TopOptionsComparison key={line.lineId} line={line} />
          ))}
        </div>
      </section>

      <HowCalculatedPanel />

      <ResultsThreeShowcase output={output} />
    </div>
  );
}
