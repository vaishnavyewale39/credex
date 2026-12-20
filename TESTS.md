# Tests

All tests use **Vitest** (`vitest.config.ts`). No test calls any real external API or reads real secrets.

## How to run

```bash
npm test          # single run (used in CI)
npm run test:watch  # watch mode
npm run lint      # ESLint
npm run typecheck # TypeScript strict check (tsc --noEmit)
```

## Test suites

### `tests/engine.test.ts` (12 tests)
Covers `src/lib/engine/costEngine.ts`:
- Hand-calculated baseline monthly cost verification.
- Quality tier enforcement on downgrades (`must_stay_frontier`, `good_enough`, `cheapest_that_works`).
- Prompt caching computed on the recommended model (never the replaced model), verified against exact hand math.
- Mutual exclusivity of routing vs. downgrade (never stacked).
- Exact integer-cent lever attribution summing to total savings across single- and multi-line workloads, plus annual = 12× monthly.
- Honesty flags: `alreadyEfficient` when savings < $50/month and `highSavingsFlag` when savings > $1,000/month.
- Zero-request edge case.
- Explicit non-double-counting proof comparing the engine's combined savings against naively summing independent levers (`engine <= naive` and `engine <= currentCost`).
- `repeatedPrefixShare` boundary values (`0` and `1`) and `minPrefixTokens` cutoff enforcement.
- Provider-specific rules: Groq non-stacking batch vs. caching and DeepSeek missing native Batch API (`"none"`).
- Descriptive error on unknown model ID.
- Top-3 model options include price, quality tier, and trade-off summary.

### `tests/intakeSchema.test.ts` (3 tests)
Covers `src/lib/schemas/intake.ts`:
- Valid structured intake payload passes with `inferred` flags and `confidence`.
- Missing required fields and negative numeric values are rejected with typed issues.
- Out-of-range shares (`< 0` or `> 1`), out-of-range confidence, and unsupported model IDs are rejected.

### `tests/intakeRoute.test.ts` (5 tests)
Covers `src/lib/intake/handler.ts`, `rateLimit.ts`, and `dailyCap.ts` (all upstream LLM calls mocked):
- Disabled flag / missing API key returns `503 DISABLED` without calling the model.
- Empty descriptions and inputs over `maxChars` (1,500) are rejected server-side (`400`).
- Valid mocked LLM JSON returns `200` with validated workload lines.
- Invalid JSON (`502 INVALID_JSON`), schema validation failure (`502 SCHEMA_INVALID`), and timeout (`504 TIMEOUT`) return typed fallback errors.
- Per-IP sliding-window rate limit (`429 RATE_LIMITED`) and daily call cap (`429 DAILY_CAP_REACHED`, returning `"AI intake is paused today, use the manual form."`).
- All 13 tricky fixtures in `tests/fixtures/intakeInputs.ts` (mixed daily/monthly, vague spend, unknown model, GPT-4-class, short, non-English, empty, over-length, multi-line, and 3 prompt-injection attempts) run through `handleIntakeRequest` with a mocked LLM.

### `tests/intakeNormalize.test.ts` (3 tests)
Covers `src/lib/intake/normalize.ts`:
- Clamps out-of-range `repeatedPrefixShare`, `batchableShare`, and `confidence` to `[0, 1]`.
- Rejects non-positive `avgInputTokens` and `avgOutputTokens` (`<= 0`).
- Maps unknown or mismatched model IDs to supported catalog models and forces `inferred.modelId = true` (and `inferred.provider = true` when mapped).

### `tests/resultsViewModel.test.ts` (6 tests)
Covers `src/lib/report/viewModel.ts` and `src/lib/report/types.ts`:
- USD currency formatting via `Intl.NumberFormat`.
- Savings percentage calculation including zero-baseline edge.
- Messaging variant selection (`low` / `neutral` / `high`) at exact `$49.99`, `$50.00`, `$1,000.00`, and `$1,000.01` boundaries.
- Lever chart data sums exactly to total monthly savings.
- Empty workload returns `null` report.
- Top-3 model options ordered cheapest-eligible first and `Report` contains no PII fields.
