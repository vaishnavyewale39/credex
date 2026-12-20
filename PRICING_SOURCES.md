# Pricing Sources

All prices below are per **1M tokens (USD)** at standard short-context list rates, checked on **2026-12-19** against each provider's official pricing documentation. Unsupported features (no caching or no native Batch API) are explicitly marked `none`. Items needing manual follow-up verification are marked `TODO`.

## OpenAI

- gpt-6.3-astra: input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-19
- Prompt caching: write $10.00 (30-min TTL; $20.00 for 12-hr) / read $0.40 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-19
- gpt-6.2-sol: input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-19
- Prompt caching: write $2.50 (30-min TTL; $5.00 for 12-hr) / read $0.10 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-19
- gpt-6-luna: input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-19
- Prompt caching: write $0.125 (30-min TTL; $0.25 for 12-hr) / read $0.01 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-19

Notes:
- Batch API: 50% off standard input/output for 24h async jobs.
- Long-context threshold: requests above 272,000 input tokens bill at 2× input/cache and 1.5× output rates.
- Verified 2026-12-20: Standard OpenAI Batch API jobs execute as independent stateless JSONL requests and do **not** stack with prompt caching (`stacksWithCaching: false`). Source: https://developers.openai.com/api/docs/pricing

## Anthropic

- claude-fable-5-2: input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- Prompt caching: write $10.00 (5-min TTL; $16.00 for 1-hr) / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- claude-opus-5-5: input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- Prompt caching: write $5.00 (5-min TTL; $8.00 for 1-hr) / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- claude-sonnet-5-5: input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- Prompt caching: write $2.50 (5-min TTL; $4.00 for 1-hr) / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- claude-haiku-5-5: input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- Prompt caching: write $0.125 (5-min TTL; $0.20 for 1-hr) / read $0.01 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19

Notes:
- Batch API: 50% off input, output, cache read, and cache write. Explicitly stacks with prompt caching (best-effort cache hits inside async batches).
- `claude-haiku-5-5` prompts > 100K tokens jump to $0.50 input / $2.50 output / $0.05 cached read.

## Google Gemini

- gemini-4-carbon: input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
- Prompt caching: write none (implicit caching >=4,096 tokens, no write surcharge as of 2026-12-19) / read $0.20 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
- gemini-4-hydrogen: input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
- Prompt caching: write none (implicit caching >=4,096 tokens, no write surcharge as of 2026-12-19) / read $0.075 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
- gemini-3.5-flash-lite: input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
- Prompt caching: write none (explicit storage $1.00 / 1M tokens / hour) / read $0.03 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19

Notes:
- Batch API: 50% off standard token rates.
- Verified 2026-12-20: Google announced a **1.25× cache-write surcharge** for interactive/standard Gemini 4 models effective **2027-01-12** ($5.00/1M for Carbon, $1.875/1M for Hydrogen) in exchange for a guaranteed 5-minute TTL on the 95% read discount. Batch API jobs are **temporarily exempt** and continue free implicit caching for now. Gemini 3.5 Flash-Lite retains existing caching rules.
- TODO: Revisit `writePer1M` after **2027-01-12** for interactive Gemini 4 traffic, and revisit `stacksWithCaching: false` once Google publishes guaranteed batch cache-hit / stacking rules.

## Mistral

- mistral-large-4: input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-19
- Prompt caching: write none (automatic prefix caching, 64-token blocks) / read $0.07 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-19
- mistral-5-flash: input $0.21 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-19
- Prompt caching: write none (automatic prefix caching, 64-token blocks) / read $0.025 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-19
- mistral-5-nano: input $0.105 / output $0.30 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-19
- Prompt caching: write none (automatic prefix caching, 64-token blocks) / read $0.0125 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-19

Notes:
- Batch API: 50% off standard rates via La Plateforme Batch API.
- `mistral-5-flash` and `mistral-5-nano` reflect preview pricing. Regional endpoints add +10%.
- Verified 2026-12-20: Mistral docs do not support stacking Batch API (50% off) with Prompt Caching (90% off input on hits); batch and caching run on separate pipelines (`stacksWithCaching: false`). Source: https://mistral.ai/pricing

## DeepSeek

- deepseek-v4-pro: input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- Prompt caching: write none (automatic disk context caching) / read $0.044 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- deepseek-flash: input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- Prompt caching: write none (automatic disk context caching) / read $0.006 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19

Notes:
- Only 2 active API models are currently listed (`deepseek-chat` and `deepseek-reasoner` are retired).
- **Peak** rates are listed above as conservative list prices. Off-peak rates (outside 01:00–04:00 and 06:00–10:00 UTC Mon–Fri, plus weekends and Chinese public holidays) are 50% off ($0.66/$1.98/$0.022 for V4 Pro; $0.15/$0.60/$0.003 for Flash).
- Batch API: `none` (DeepSeek has no native asynchronous Batch API).

## Groq (Hosted Open-Weight)

- qwen/qwen3.8-27b: input $0.80 / output $4.00 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-19
- Prompt caching: none — https://console.groq.com/docs/models — checked 2026-12-19
- openai/gpt-oss-120b: input $0.15 / output $0.60 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-19
- Prompt caching: write none (automatic, 2-hr TTL) / read $0.075 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-19
- openai/gpt-oss-20b: input $0.075 / output $0.30 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-19
- Prompt caching: write none (automatic, 2-hr TTL) / read $0.0375 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-19

Notes:
- Batch API: 50% off for 24h windows (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, and `qwen/qwen3.8-27b`). Groq explicitly documents that **Batch API does NOT stack with prompt caching** (`stacksWithCaching: false`).
- Verified 2026-12-20: `qwen/qwen3.8-27b` does **not** support Groq prompt caching (`"none"`, restricted to GPT-OSS models) and **does** support Groq Batch API (`/v1/chat/completions`, 50% off). Source: https://console.groq.com/docs/models
