"use client";

export function InferredBadge({ fieldLabel }: { fieldLabel: string }) {
  const tip = `${fieldLabel} was inferred or defaulted by AI intake — double-check and edit if needed.`;

  return (
    <span
      className="group relative inline-flex cursor-help items-center rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
      tabIndex={0}
      role="note"
      title={tip}
      aria-label={tip}
    >
      Inferred
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 hidden w-56 -translate-x-1/2 rounded bg-neutral-900 px-2 py-1.5 text-center text-[11px] font-normal leading-snug text-white shadow group-hover:block group-focus:block"
      >
        {tip}
      </span>
    </span>
  );
}
