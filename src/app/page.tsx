import { DynamicHeroTokenCubes } from "@/components/three/DynamicThree";
import { WorkloadOptimizer } from "@/components/WorkloadOptimizer";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-8 border-b border-slate-200 pb-6 dark:border-slate-800">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Meterline
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          LLM Cost Optimizer
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
          Estimate your monthly LLM spend and deterministic savings across model
          downgrades, routing, batch pricing, prompt caching, and Meterline&apos;s
          20% committed capacity discount. No sign-up required.
        </p>
      </header>

      <WorkloadOptimizer />

      <section aria-hidden="true" className="mt-12">
        <DynamicHeroTokenCubes />
      </section>
    </main>
  );
}
