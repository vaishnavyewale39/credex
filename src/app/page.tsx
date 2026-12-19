import { WorkloadOptimizer } from "@/components/WorkloadOptimizer";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-8 border-b border-neutral-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          Meterline
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-neutral-900">
          LLM Cost Optimizer
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-600">
          Estimate your monthly LLM spend and deterministic savings across model
          downgrades, routing, batch pricing, prompt caching, and Meterline&apos;s
          20% committed capacity discount. No sign-up required.
        </p>
      </header>

      <WorkloadOptimizer />
    </main>
  );
}
