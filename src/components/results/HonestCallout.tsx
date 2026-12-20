"use client";

import { formatUsd, selectMessagingVariant } from "@/lib/report/viewModel";

export function HonestCallout({
  monthlySavingsDollars,
  alreadyEfficient,
}: {
  monthlySavingsDollars: number;
  alreadyEfficient: boolean;
}) {
  const variant = selectMessagingVariant(monthlySavingsDollars, alreadyEfficient);

  if (variant === "low") {
    return (
      <section
        aria-labelledby="callout-heading"
        className="rounded-xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900/70"
      >
        <h2
          id="callout-heading"
          className="text-base font-semibold text-slate-900 dark:text-slate-100"
        >
          Your setup is already efficient
        </h2>
        <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
          Estimated total savings are {formatUsd(monthlySavingsDollars)}/month
          (under $50/month). We won&apos;t pad the numbers — your current model
          and workload mix leave little room for dramatic cuts today.
        </p>

        <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-950">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            Tell me when prices drop for my stack
          </p>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Get notified if provider list prices or caching rules change for these models.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <label htmlFor="price-drop-email" className="sr-only">
              Work email for price-drop alerts
            </label>
            <input
              id="price-drop-email"
              type="email"
              disabled
              placeholder="you@company.com"
              className="w-full rounded-md border border-slate-300 bg-slate-100 px-3 py-2 text-sm text-slate-500 sm:max-w-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
            />
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="cursor-not-allowed rounded-md border border-slate-300 bg-slate-200 px-4 py-2 text-sm font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
            >
              Notify me (coming Day 4)
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (variant === "high") {
    return (
      <section
        aria-labelledby="callout-heading"
        className="rounded-xl border border-blue-200 bg-blue-50/80 p-6 dark:border-blue-900/60 dark:bg-blue-950/40"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-800 dark:text-blue-300">
              High-impact optimization opportunity
            </p>
            <h2
              id="callout-heading"
              className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-50"
            >
              Capture {formatUsd(monthlySavingsDollars)}/month with routing and Meterline committed capacity
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-700 dark:text-slate-300">
              At this spend level, combining deterministic task routing with
              Meterline&apos;s flat 20% committed capacity discount locks in
              predictable unit economics. Sanity-check your token counts and
              quality tiers on live traffic before migrating.
            </p>
          </div>
          <a
            href="#book-a-call-day4"
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            Book a call
          </a>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="callout-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <h2
        id="callout-heading"
        className="text-sm font-semibold text-slate-900 dark:text-slate-100"
      >
        Practical savings summary
      </h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
        These {formatUsd(monthlySavingsDollars)}/month savings reflect published
        list prices and conservative caching/routing assumptions. Validate
        quality on a representative sample before switching production traffic.
      </p>
    </section>
  );
}
