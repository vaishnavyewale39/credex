# Build Log

## Day 1 — 2026-12-18
**Hours worked:** <ME TO FILL>
**Shipped today:** Repository initialised on GitHub (`vaishnavyewale39/credex`) with initial `README.md`.
**Learned:** Nothing technical yet — setup only.
**Stuck on:** Nothing.
**Tomorrow:** Scaffold the Next.js app, verify current model pricing, build the deterministic cost engine with Vitest tests and CI, and ship plain-English intake plus the editable workload form.

## Day 2 — 2026-12-19
**Hours worked:** <ME TO FILL>
**Shipped today:**
- Scaffolded Next.js (App Router), TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), Tailwind v4, ESLint, Vitest, Zod, `.gitignore`, and `.env.example`.
- Added verified model pricing, caching rules, batch rules, and quality tier data for OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Groq (hosted open-weight) in `src/lib/data/models.ts` and `src/lib/data/tiers.ts`.
- Documented `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `ARCHITECTURE.md` (cost engine lever order stub + in-memory rate-limit note), and `PROMPTS.md`.
- Implemented the pure, deterministic, integer-cent cost engine (`src/lib/engine/costEngine.ts`) with non-stacking downgrade vs. routing, batch pricing, caching on the final model mix, and Meterline's flat 20% committed capacity discount applied last.
- Added 12 Vitest engine tests (`tests/engine.test.ts`), including hand-calculated baseline math and an explicit non-double-counting check, plus `.github/workflows/ci.yml` (lint, typecheck, test on push to `main`).
- Added Zod intake output schema and typed validation helper (`src/lib/schemas/intake.ts`) with 3 test suites (`tests/intakeSchema.test.ts`).
- Built server-only `POST /api/intake` route using Gemini structured output with configurable model name, 10s timeout, 1,500-char limit, in-memory per-IP rate limiter, in-memory daily call cap, `INTAKE_ENABLED` / missing-key handling, and 5 mocked route tests (`tests/intakeRoute.test.ts`).
- Built the accessible landing page, plain-English intake textarea, manual entry mode, editable multi-line review form with `Inferred` badges + tooltips, versioned SSR-safe `localStorage` persistence, and a temporary plain calculation preview (`src/components/`).
**Assumptions made:**
- Short-context standard list prices are used as baseline; long-context surcharges (e.g., OpenAI >272K, Anthropic Haiku 5.5 >100K) are noted in `PRICING_SOURCES.md` and `models.ts`.
- DeepSeek exposes only 2 active API models (`deepseek-v4-pro` and `deepseek-flash`), no native Batch API (`"none"`), and peak/off-peak rates; **peak** rates are used conservatively as list price.
- Where batch + prompt caching stacking could not be verified from official docs (OpenAI, Google Gemini, Mistral), `stacksWithCaching` is set conservatively to `false` and flagged `TODO`.
- Google announced a 1.25× cache-write surcharge on Gemini 4 effective 2027-01-12; as of 2026-12-19 implicit caching has no write surcharge (`writePer1M: null`).
- Steady-state cache writes are assumed to be 5% of cache-eligible prefix tokens (`assumedWriteFraction: 0.05`); if write overhead makes caching more expensive, caching is skipped (`$0` savings).
- `qwen/qwen3.8-27b` on Groq is marked `"none"` for both caching and batch pending verification (`TODO`).
- Task-specific routing splits (`ROUTING_SPLIT_BY_TASK` in `src/lib/data/tiers.ts`): classification/extraction 75%, summarisation 55%, chat 45%, RAG Q&A 40%, code generation 25%, agentic 10%.
- Meterline's flat 20% committed-capacity discount is applied **last** on already-reduced list-equivalent spend.
- Quality tiers are conservative where per-task public benchmark URLs were not directly fetched in-session (every gap is marked `TODO` in `MODEL_TIERS.md`).
- In-memory rate limiting and daily cap in `/api/intake` are temporary for Day 2 and will not persist across serverless cold starts.
**Learned:**
- Real-world provider rules diverge sharply: Anthropic explicitly stacks batch + caching, Groq explicitly does **not** stack them, DeepSeek has no native Batch API (only off-peak windows), and OpenAI/Anthropic charge 1.25× cache write fees while Gemini 4 is transitioning to 1.25× in January 2027.
- Writing engine tests immediately caught two overly optimistic assumptions in our test fixtures (that `gpt-6.3-astra` wouldn't downgrade to `claude-opus-5-5` at Tier 1, and that `deepseek-flash` wouldn't downgrade to `openai/gpt-oss-120b` at Tier 2 for summarisation).
**Stuck on:** No live `GEMINI_API_KEY` was configured in this workspace, so `/api/intake` was verified with mocked upstream responses rather than live Gemini calls.
**Tomorrow:** Day 3 — build the real results page with visual lever charts, side-by-side top-3 model comparison, and honest low (`alreadyEfficient`) and high (`highSavingsFlag`) savings messaging.

## Day 3 — 2026-12-20
**Hours worked:** <ME TO FILL>
**Shipped today:**
- **Part 0 clean-up & verification:** Resolved batch+caching stacking TODOs for OpenAI, Mistral, and Groq Qwen 3.8 27B from official docs (checked 2026-12-20); documented Google Gemini's 2027-01-12 1.25× write fee & temporary batch exemption; attached concrete Artificial Analysis / Vals SWE-bench / Arena / provider doc sources to `MODEL_TIERS.md`. Added `normalizeIntakeOutput` (`src/lib/intake/normalize.ts`), 13 tricky fixtures (`tests/fixtures/intakeInputs.ts`), `npm run intake:smoke` (`scripts/intake-smoke.mjs`), and verified zero secret hits across working tree and git history.
- **Part 1 results page (`/results`):** Added PII-free `Report` type (`src/lib/report/types.ts`) and pure view-model helpers (`src/lib/report/viewModel.ts`), headline metrics with `tabular-nums` + `Intl.NumberFormat` + reduced-motion-safe count-up, per-line breakdown cards, expandable "How we calculated this" panel reading constants directly from the engine/data modules, honest low/neutral/high callouts (at `$50` and `$1,000` boundaries), responsive keyboard-accessible top-3 model comparison, and an accessible Okabe-Ito 2D SVG lever chart + data table. Added 6 unit tests in `tests/resultsViewModel.test.ts`.
- **Part 2 Three.js visuals:** Added lazy-loaded (`next/dynamic`, `ssr: false`), `dpr={[1, 1.5]}`, `frameloop="demand"`, `IntersectionObserver`-paused 3D components (`HeroTokenCubes`, `LeverChart3D`, `SavingsMeter3D`) with static fallbacks for `prefers-reduced-motion` and missing WebGL.
**Assumptions made:**
- `HeroTokenCubes` and `SavingsMeter3D` use demand-driven 16–20fps intervals only while visible in viewport and motion is allowed; `LeverChart3D` renders on demand via `OrbitControls`.
- Inline SVG was chosen over a third-party 2D charting library so the primary `/results` route has zero extra chart-library bundle overhead.
**Learned:**
- Keeping `normalizeIntakeOutput` separate from strict Zod validation lets us clamp minor numeric drift and map unknown models (with `inferred` flags forced `true`) while still rejecting invalid non-positive token counts.
- TypeScript's control-flow narrowing catches redundant union checks (`m.batch === "none" || !m.batch.stacksWithCaching`) cleanly.
**Stuck on:** Still no live `npm run intake:smoke` run in this session (left for the user with their own `.env.local` key); Lighthouse CLI was not run in this environment (bundle sizes measured via `next build`).
**Tomorrow:** Day 4 — lead capture (email, optional company/role/spend band), Supabase storage, Resend email, rate limiting on the lead form, public report URLs with email/company stripped, dynamic 2D JSX OG image, and Twitter/X card tags.
