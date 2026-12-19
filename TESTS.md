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
