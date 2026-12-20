import { ResultsView } from "@/components/results/ResultsView";

export default function ResultsPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Meterline
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          LLM Cost Optimization Report
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
          Deterministic savings breakdown across model strategy, batch pricing,
          prompt caching, and Meterline committed capacity.
        </p>
      </header>

      <ResultsView />
    </main>
  );
}
