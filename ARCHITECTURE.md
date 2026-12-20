# Architecture (Stub — Day 1 & Day 2)

This document will be expanded in Days 3–5 (results UI, persistence, sharing, and observability).

## Cost engine lever order

All calculations live in pure, deterministic TypeScript under `src/lib/engine/` (no React, no network imports). Internal arithmetic tracks integer cents (rounding carefully at each stage) and computes savings deltas between consecutive stages so **lever attributions sum exactly to total savings** with zero double-counting.

The levers execute in this exact order:

1. **Current monthly cost (baseline)**
   - Computed from published short-context per-token list prices on the user's current model (`requestsPerMonth × (avgInputTokens × inputPer1M + avgOutputTokens × outputPer1M) / 1_000_000`).
2. **Model strategy — choose the better of two mutually exclusive alternatives (NOT stacked)**
   - **(a) Downgrade:** pick the cheapest supported model across all providers whose quality tier for `taskType` satisfies `qualityRequirement` (`must_stay_frontier` → Tier 1, `good_enough` → Tier 2+, `cheapest_that_works` → Tier 3+), evaluated at list price.
   - **(b) Routing:** route an assumed task-dependent share of easy requests to the current provider's smallest model (`ROUTING_SPLIT_BY_TASK`), keeping the remaining requests on the current model.
   - Pick whichever option yields the lower list-price monthly cost. If neither beats the current model, keep the current model with `$0` model-strategy savings.
3. **Batch pricing**
   - Applied to `batchableShare` of the **resulting model mix** from step 2, using each model's real `batch` rule (`"none"` yields `$0` savings, e.g., DeepSeek).
4. **Prompt caching**
   - Applied to `repeatedPrefixShare` of input tokens **on the model(s) the user actually ends up on** after step 2 — never on a replaced model.
   - Uses each model's real cache read price and cache write price (`writePer1M`), accounting honestly for steady-state cache-write overhead (`assumedWriteFraction`, default 5% of cache-eligible prefix tokens).
   - Respects provider batch+caching stacking rules: when `batch.stacksWithCaching === false` (e.g., Groq), caching applies only to the non-batch share `(1 - batchableShare)`; when `true` (e.g., Anthropic), caching also applies to the batch share at the batch-discounted cache rates.
   - Respects `minPrefixTokens` when specified (if `avgInputTokens × repeatedPrefixShare < minPrefixTokens`, caching does not trigger and yields `$0`).
5. **Meterline committed capacity (flat 20% off)**
   - Applied **LAST** on the already-reduced list-equivalent monthly spend from step 4.
   - Assumption: Meterline's 20% committed-capacity discount applies evenly to the post-optimization bill rather than stacking on top of pre-optimization spend, preventing inflated savings claims.

### Honesty & edge-case guarantees
- `alreadyEfficient`: `true` when total monthly savings < `$50.00`.
- `highSavingsFlag`: `true` when total monthly savings > `$1,000.00` (signals the UI to show a sanity-check note encouraging validation on real traffic).
- Zero requests: returns `$0` cost and `$0` savings across all levers.
- Unknown model ID: throws a descriptive error (and Zod validation rejects it at form/API boundaries).

## Plain-English intake abuse protection (note for serverless deployment)

The `/api/intake` route uses:
- Server-side input length cap (`INTAKE_MAX_CHARS`, default 1,500)
- Per-IP sliding-window rate limiter (`INTAKE_RATE_LIMIT_PER_MIN`, default 10)
- Daily call counter cap (`INTAKE_DAILY_CAP`, default 200)
- Hard request timeout (`INTAKE_TIMEOUT_MS`, default 10,000 ms)

> **Important limitation:** Both the per-IP rate limiter and the daily call counter are **in-memory** for Day 2. They do **not** persist across serverless cold starts or multiple instances and must move to a persistent store (e.g., Redis / Upstash / Supabase) before public production launch.

## Results page data flow (Day 3)

1. The user confirms their workload on `/` (`WorkloadOptimizer`), which validates with `workloadListSchema`, stamps `confirmedAt`, writes to versioned `localStorage` (`meterline:workload:v1`), and navigates to `/results`.
2. `/results` (`ResultsView`) hydrates from `localStorage`, runs `buildReport(lines, confirmedAt)` in `src/lib/report/viewModel.ts` (calling `optimizeWorkload` deterministically), and produces a PII-free `Report` (`version`, `engineVersion`, `pricesCheckedAt`, `createdAt`, `inputLines`, `output`).
3. Clicking **Edit workload** navigates back to `/` where `WorkloadOptimizer` restores all saved inputs and inferred flags.

## Chart and 3D library choices

- **2D lever chart (`LeverChart2D.tsx`):** Implemented as **zero-dependency inline SVG** + an accessible HTML `<table>` using an Okabe-Ito colour-blind-safe palette. Avoiding an external 2D charting library keeps the primary `/results` bundle small and guarantees exact numeric alignment with `buildLeverChartData`.
- **3D visuals (`three`, `@react-three/fiber`, `@react-three/drei`):** Used strictly for decorative enhancements (`HeroTokenCubes`, `LeverChart3D`, `SavingsMeter3D`) wrapped in `next/dynamic` (`ssr: false`), placed below primary content, capped at `dpr={[1, 1.5]}`, `frameloop="demand"`, paused off-screen via `IntersectionObserver`, and replaced by static fallbacks when `prefers-reduced-motion: reduce` or WebGL is unavailable.
