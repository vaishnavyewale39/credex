"use client";

import dynamic from "next/dynamic";
import type { OptimizationResult } from "@/lib/engine";

export const DynamicHeroTokenCubes = dynamic(
  () => import("@/components/three/HeroTokenCubes").then((m) => m.HeroTokenCubes),
  { ssr: false },
);

const DynamicLeverChart3D = dynamic(
  () => import("@/components/three/LeverChart3D").then((m) => m.LeverChart3D),
  { ssr: false },
);

const DynamicSavingsMeter3D = dynamic(
  () => import("@/components/three/SavingsMeter3D").then((m) => m.SavingsMeter3D),
  { ssr: false },
);

export function ResultsThreeShowcase({ output }: { output: OptimizationResult }) {
  return (
    <section
      aria-hidden="true"
      className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Interactive 3D view (decorative)
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Drag to orbit the lever columns; pauses when off-screen
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <DynamicLeverChart3D output={output} />
        </div>
        <div>
          <DynamicSavingsMeter3D monthlySavingsDollars={output.monthly.savings.total} />
        </div>
      </div>
    </section>
  );
}
