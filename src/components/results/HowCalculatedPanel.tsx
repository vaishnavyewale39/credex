"use client";

import { useState } from "react";
import { MODELS, PROVIDERS } from "@/lib/data/models";
import { ROUTING_SPLIT_BY_TASK, TASK_TYPE_LABELS, type TaskType } from "@/lib/data/tiers";
import { COMMITTED_CAPACITY_DISCOUNT } from "@/lib/engine";

export function HowCalculatedPanel() {
  const [open, setOpen] = useState(false);
  const committedPct = Math.round(COMMITTED_CAPACITY_DISCOUNT * 100);
  const defaultWriteFrac =
    MODELS.find((m) => m.caching !== "none")?.caching !== "none"
      ? (MODELS.find((m) => m.caching !== "none")!.caching as { assumedWriteFraction: number })
          .assumedWriteFraction
      : 0.05;

  const nonStackingProviders = Object.values(PROVIDERS)
    .filter((p) => {
      const providerModels = MODELS.filter((m) => m.provider === p.id);
      return providerModels.some(
        (m) => m.batch === "none" || !m.batch.stacksWithCaching,
      );
    })
    .map((p) => `${p.displayName}: ${p.notes}`);

  return (
    <section
      aria-labelledby="how-calc-heading"
      className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls="how-calc-body"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-5 py-4 text-left focus:outline-none focus:ring-2 focus:ring-slate-900 focus:ring-inset dark:focus:ring-slate-100"
      >
        <h2
          id="how-calc-heading"
          className="text-base font-semibold text-slate-900 dark:text-slate-100"
        >
          How we calculated this
        </h2>
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
          {open ? "Hide details ▲" : "Show details ▼"}
        </span>
      </button>

      {open && (
        <div
          id="how-calc-body"
          className="space-y-4 border-t border-slate-200 px-5 py-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300"
        >
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">
              1. Deterministic lever order (zero double-counting)
            </h3>
            <ol className="mt-1.5 list-decimal space-y-1 pl-5">
              <li>
                <strong>Baseline:</strong> current monthly spend from published short-context per-token list prices.
              </li>
              <li>
                <strong>Model strategy (mutually exclusive):</strong> pick the cheaper of (a) downgrading to the lowest-cost model meeting your quality tier or (b) routing easy requests to the current provider&apos;s smallest model. Never stacked.
              </li>
              <li>
                <strong>Batch pricing:</strong> applied to your batchable share on the resulting model mix from step 2.
              </li>
              <li>
                <strong>Prompt caching:</strong> applied to your repeated-prefix share on the model(s) you actually end up on (never on a replaced model).
              </li>
              <li>
                <strong>Meterline committed capacity ({committedPct}% off):</strong> applied <strong>last</strong> on the already-reduced list-equivalent spend so savings are never overstated.
              </li>
            </ol>
          </div>

          <div>
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">
              2. Assumed routing splits per task type
            </h3>
            <ul className="mt-1.5 space-y-1 text-xs">
              {(Object.keys(ROUTING_SPLIT_BY_TASK) as TaskType[]).map((task) => {
                const entry = ROUTING_SPLIT_BY_TASK[task];
                return (
                  <li key={task}>
                    <strong>{TASK_TYPE_LABELS[task]}:</strong>{" "}
                    {Math.round(entry.smallModelShare * 100)}% small model — {entry.rationale}
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">
              3. Cache-write cost &amp; provider stacking rules
            </h3>
            <p className="mt-1 text-xs">
              Steady-state cache writes are modeled at{" "}
              <strong>{Math.round(defaultWriteFrac * 100)}%</strong> of cache-eligible
              prefix tokens using each provider&apos;s real write price (e.g., 1.25× on
              OpenAI and Anthropic; no write surcharge on implicit/automatic caches as
              of 2026-12-20). If write overhead exceeds read savings, caching is skipped.
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs">
              {nonStackingProviders.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
