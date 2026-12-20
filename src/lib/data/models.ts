/**
 * Single source of truth for LLM provider metadata, model pricing,
 * caching mechanics, and batch API rules.
 *
 * Every price was checked against the provider's official documentation on 2026-12-19.
 * Where a provider does not support prompt caching or a native Batch API, the value is
 * explicitly the literal `"none"` — never an accidental zero.
 *
 * Where a specific sub-rule could not be directly verified from the official page
 * (for example, exact batch+caching stacking rules for some providers), it is marked
 * with a `TODO` comment and handled conservatively in the cost engine.
 */

export const DATE_CHECKED = "2026-12-19";

export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq";

export interface ProviderInfo {
  id: ProviderId;
  displayName: string;
  pricingUrl: string;
  /** Default small model id on this provider used for routing calculations. */
  routingSmallModelId: string;
  notes: string;
}

export interface CachingConfig {
  /** Cost per 1M tokens when reading a cached prefix. */
  readPer1M: number;
  /**
   * Cost per 1M tokens to write a cached prefix.
   * `null` means the provider uses automatic/implicit caching with no separate write surcharge.
   */
  writePer1M: number | null;
  /**
   * Assumed fraction of cache-eligible prefix tokens that incur a cache write
   * (vs. a warm cache read) in steady-state production traffic.
   * Conservative assumption documented in ARCHITECTURE.md.
   */
  assumedWriteFraction: number;
  /** Optional minimum prefix length in tokens before caching activates. */
  minPrefixTokens?: number;
  /** Optional TTL label (e.g., "5-min", "30-min", "implicit"). */
  ttlLabel: string;
  /** Optional explicit cache storage fee per 1M tokens per hour. */
  storagePer1MPerHour?: number;
  /** Plain-English summary of this provider's caching rule. */
  description: string;
}

export type CachingRule = "none" | CachingConfig;

export interface BatchConfig {
  /** Discount fraction off standard list price (e.g. 0.5 = 50% off). */
  discountRate: number;
  /**
   * Whether prompt caching discounts stack with Batch API pricing.
   * When false, batch requests receive only the batch discount (no caching discount).
   */
  stacksWithCaching: boolean;
  /** Plain-English summary of this provider's batch rule. */
  description: string;
}

export type BatchRule = "none" | BatchConfig;

export interface ModelSpec {
  id: string;
  provider: ProviderId;
  displayName: string;
  /** Model size slot within its provider lineup. */
  familyRole: "flagship" | "mid" | "small";
  /** Standard short-context input price in USD per 1M tokens. */
  inputPer1M: number;
  /** Standard short-context output price in USD per 1M tokens. */
  outputPer1M: number;
  caching: CachingRule;
  batch: BatchRule;
  /** Maximum context window in tokens. */
  contextWindow: number;
  /** Optional long-context threshold note (for transparency). */
  longContextNote?: string;
  /** Official provider pricing documentation URL. */
  sourceUrl: string;
  /** ISO date when this entry was checked (YYYY-MM-DD). */
  dateChecked: string;
  /** Optional notes or TODOs for unverified edge rules. */
  notes?: string;
}

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  openai: {
    id: "openai",
    displayName: "OpenAI",
    pricingUrl: "https://developers.openai.com/api/docs/pricing",
    routingSmallModelId: "gpt-6-luna",
    notes:
      "Long-context rates apply above 272K input tokens (2x input/cache, 1.5x output).",
  },
  anthropic: {
    id: "anthropic",
    displayName: "Anthropic",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    routingSmallModelId: "claude-haiku-5-5",
    notes:
      "Batch API (50% off) explicitly stacks with prompt caching on best-effort cache hits.",
  },
  google: {
    id: "google",
    displayName: "Google Gemini",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    routingSmallModelId: "gemini-3.5-flash-lite",
    notes:
      "Gemini 4 uses implicit caching only as of 2026-12-19; Google announced a 1.25x cache-write fee effective 2027-01-12.",
  },
  mistral: {
    id: "mistral",
    displayName: "Mistral",
    pricingUrl: "https://mistral.ai/pricing",
    routingSmallModelId: "mistral-5-nano",
    notes:
      "Mistral 5 Flash and Nano list preview pricing. Regional endpoints add +10%.",
  },
  deepseek: {
    id: "deepseek",
    displayName: "DeepSeek",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    routingSmallModelId: "deepseek-flash",
    notes:
      "No native Batch API. Peak rates are used conservatively; off-peak (outside 01:00–04:00 and 06:00–10:00 UTC Mon–Fri) is 50% off.",
  },
  groq: {
    id: "groq",
    displayName: "Groq (Open-Weight)",
    pricingUrl: "https://console.groq.com/docs/models",
    routingSmallModelId: "openai/gpt-oss-20b",
    notes:
      "Hosted open-weight models. Groq Batch API explicitly does NOT stack with prompt caching.",
  },
};

export const MODELS: ModelSpec[] = [
  // ─── OpenAI ────────────────────────────────────────────────────────────────
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    displayName: "GPT-6.3 Astra",
    familyRole: "flagship",
    inputPer1M: 8.0,
    outputPer1M: 40.0,
    caching: {
      readPer1M: 0.4,
      writePer1M: 10.0, // 30-min write TTL (1.25x input)
      assumedWriteFraction: 0.05,
      minPrefixTokens: 1024,
      ttlLabel: "30-min write",
      description:
        "Cached reads $0.40/1M (95% off). 30-min write $10.00/1M (1.25x input); 12-hr write is $20.00/1M.",
    },
    batch: {
      discountRate: 0.5,
      stacksWithCaching: false,
      description:
        "50% off standard input/output for 24h async Batch API. Stateless batch jobs do not stack with prompt caching.",
    },
    contextWindow: 1_050_000,
    longContextNote: "Above 272K input: $16.00 in / $60.00 out / $0.80 cached.",
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    dateChecked: DATE_CHECKED,
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    displayName: "GPT-6.2 Sol",
    familyRole: "mid",
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    caching: {
      readPer1M: 0.1,
      writePer1M: 2.5, // 30-min write TTL (1.25x input)
      assumedWriteFraction: 0.05,
      minPrefixTokens: 1024,
      ttlLabel: "30-min write",
      description:
        "Cached reads $0.10/1M (95% off). 30-min write $2.50/1M (1.25x input); 12-hr write is $5.00/1M.",
    },
    batch: {
      discountRate: 0.5,
      stacksWithCaching: false,
      description:
        "50% off standard input/output for 24h async Batch API. Stateless batch jobs do not stack with prompt caching.",
    },
    contextWindow: 1_050_000,
    longContextNote: "Above 272K input: $4.00 in / $15.00 out / $0.20 cached.",
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    dateChecked: DATE_CHECKED,
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    displayName: "GPT-6 Luna",
    familyRole: "small",
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    caching: {
      readPer1M: 0.01,
      writePer1M: 0.125, // 30-min write TTL (1.25x input)
      assumedWriteFraction: 0.05,
      minPrefixTokens: 1024,
      ttlLabel: "30-min write",
      description:
        "Cached reads $0.01/1M (90% off). 30-min write $0.125/1M (1.25x input); 12-hr write is $0.25/1M.",
    },
    batch: {
      discountRate: 0.5,
      stacksWithCaching: false,
      description:
        "50% off standard input/output for 24h async Batch API. Stateless batch jobs do not stack with prompt caching.",
    },
    contextWindow: 1_050_000,
    longContextNote: "Above 272K input: $0.20 in / $0.75 out / $0.02 cached.",
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    dateChecked: DATE_CHECKED,
  },

  // ─── Anthropic ─────────────────────────────────────────────────────────────
  {
    id: "claude-fable-5-2",
    provider: "anthropic",
    displayName: "Claude Fable 5.2",
    familyRole: "flagship",
    inputPer1M: 8.0,
    outputPer1M: 40.0,
    caching: {
      readPer1M: 0.2, // 0.025x input
      writePer1M: 10.0, // 5-min TTL (1.25x input)
      assumedWriteFraction: 0.05,
      ttlLabel: "5-min write",
      description:
        "Cached reads $0.20/1M (0.025x). 5-min write $10.00/1M (1.25x); 1-hr write is $16.00/1M (2x).",
    },
    batch: {
      discountRate: 0.5,
      stacksWithCaching: true,
      description:
        "50% off input, output, cache read, and cache write. Stacks with prompt caching (best-effort hits).",
    },
    contextWindow: 1_000_000,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    dateChecked: DATE_CHECKED,
  },
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    displayName: "Claude Opus 5.5",
    familyRole: "flagship",
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    caching: {
      readPer1M: 0.2, // 0.05x input
      writePer1M: 5.0, // 5-min TTL (1.25x input)
      assumedWriteFraction: 0.05,
      ttlLabel: "5-min write",
      description:
        "Cached reads $0.20/1M (0.05x). 5-min write $5.00/1M (1.25x); 1-hr write is $8.00/1M (2x).",
    },
    batch: {
      discountRate: 0.5,
      stacksWithCaching: true,
      description:
        "50% off input, output, cache read, and cache write. Stacks with prompt caching (best-effort hits).",
    },
    contextWindow: 1_000_000,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    dateChecked: DATE_CHECKED,
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    displayName: "Claude Sonnet 5.5",
    familyRole: "mid",
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    caching: {
      readPer1M: 0.1, // 0.05x input
      writePer1M: 2.5, // 5-min TTL (1.25x input)
      assumedWriteFraction: 0.05,
      ttlLabel: "5-min write",
      description:
        "Cached reads $0.10/1M (0.05x). 5-min write $2.50/1M (1.25x); 1-hr write is $4.00/1M (2x).",
    },
    batch: {
      discountRate: 0.5,
      stacksWithCaching: true,
      description:
        "50% off input, output, cache read, and cache write. Stacks with prompt caching (best-effort hits).",
    },
    contextWindow: 1_000_000,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    dateChecked: DATE_CHECKED,
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    displayName: "Claude Haiku 5.5",
    familyRole: "small",
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    caching: {
      readPer1M: 0.01, // 0.10x input (<=100K)
      writePer1M: 0.125, // 5-min TTL (1.25x input)
      assumedWriteFraction: 0.05,
      ttlLabel: "5-min write",
      description:
        "Cached reads $0.01/1M (<=100K). 5-min write $0.125/1M (1.25x); 1-hr write is $0.20/1M (2x).",
    },
    batch: {
      discountRate: 0.5,
      stacksWithCaching: true,
      description:
        "50% off input, output, cache read, and cache write. Stacks with prompt caching (best-effort hits).",
    },
    contextWindow: 1_000_000,
    longContextNote: "Above 100K input: $0.50 in / $2.50 out / $0.05 cached.",
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    dateChecked: DATE_CHECKED,
  },

  // ─── Google Gemini ─────────────────────────────────────────────────────────
  {
    id: "gemini-4-carbon",
    provider: "google",
    displayName: "Gemini 4 Carbon",
    familyRole: "flagship",
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    caching: {
      readPer1M: 0.2,
      writePer1M: null,
      assumedWriteFraction: 0.05,
      minPrefixTokens: 4096,
      ttlLabel: "implicit",
      description:
        "Implicit caching (>=4,096 token prefix): reads $0.20/1M (95% off), no write surcharge as of 2026-12-19 (1.25x write fee announced for 2027-01-12).",
    },
    batch: {
      discountRate: 0.5,
      // TODO: Batch API jobs are temporarily excluded from the Gemini 4 caching update and Google docs do not publish a guaranteed batch cache-hit rate.
      stacksWithCaching: false,
      description:
        "50% off standard token rates via Batch API. Temporarily exempt from the 2027-01-12 1.25x cache-write fee; stacking kept false conservatively.",
    },
    contextWindow: 1_048_576,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    dateChecked: DATE_CHECKED,
    notes:
      "TODO: Update interactive writePer1M to $5.00 (1.25x) effective 2027-01-12 (batch jobs temporarily exempt). Revisit stacking when Google publishes batch caching support details.",
  },
  {
    id: "gemini-4-hydrogen",
    provider: "google",
    displayName: "Gemini 4 Hydrogen",
    familyRole: "mid",
    inputPer1M: 1.5,
    outputPer1M: 7.5,
    caching: {
      readPer1M: 0.075,
      writePer1M: null,
      assumedWriteFraction: 0.05,
      minPrefixTokens: 4096,
      ttlLabel: "implicit",
      description:
        "Implicit caching (>=4,096 token prefix): reads $0.075/1M (95% off), no write surcharge as of 2026-12-19 (1.25x write fee announced for 2027-01-12).",
    },
    batch: {
      discountRate: 0.5,
      // TODO: Batch API jobs are temporarily excluded from the Gemini 4 caching update and Google docs do not publish a guaranteed batch cache-hit rate.
      stacksWithCaching: false,
      description:
        "50% off standard token rates via Batch API. Temporarily exempt from the 2027-01-12 1.25x cache-write fee; stacking kept false conservatively.",
    },
    contextWindow: 1_048_576,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    dateChecked: DATE_CHECKED,
    notes:
      "TODO: Update interactive writePer1M to $1.875 (1.25x) effective 2027-01-12 (batch jobs temporarily exempt). Revisit stacking when Google publishes batch caching support details.",
  },
  {
    id: "gemini-3.5-flash-lite",
    provider: "google",
    displayName: "Gemini 3.5 Flash-Lite",
    familyRole: "small",
    inputPer1M: 0.3,
    outputPer1M: 2.5,
    caching: {
      readPer1M: 0.03,
      writePer1M: null,
      assumedWriteFraction: 0.05,
      ttlLabel: "implicit/explicit",
      storagePer1MPerHour: 1.0,
      description:
        "Cached reads $0.03/1M (90% off). No separate write fee; explicit caches incur $1.00/1M tokens/hour storage (not billed in default implicit estimate).",
    },
    batch: {
      discountRate: 0.5,
      // TODO: Google docs do not publish a guaranteed batch cache-hit rate or stacking rule for Gemini 3.5 Flash-Lite.
      stacksWithCaching: false,
      description: "50% off standard token rates via Batch API (stacking kept false conservatively).",
    },
    contextWindow: 1_048_576,
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    dateChecked: DATE_CHECKED,
    notes: "TODO: Revisit if Google documents guaranteed Batch + context caching stacking for Gemini 3.5.",
  },

  // ─── Mistral ───────────────────────────────────────────────────────────────
  {
    id: "mistral-large-4",
    provider: "mistral",
    displayName: "Mistral Large 4",
    familyRole: "flagship",
    inputPer1M: 0.7,
    outputPer1M: 2.1,
    caching: {
      readPer1M: 0.07,
      writePer1M: null,
      assumedWriteFraction: 0.05,
      minPrefixTokens: 64,
      ttlLabel: "automatic",
      description:
        "Automatic prefix caching (64-token blocks): cached reads $0.07/1M (90% off), no separate write fee documented.",
    },
    batch: {
      discountRate: 0.5,
      stacksWithCaching: false,
      description:
        "50% off standard rates via La Plateforme Batch API. Batch and prompt caching do not stack.",
    },
    contextWindow: 1_000_000,
    sourceUrl: "https://mistral.ai/pricing",
    dateChecked: DATE_CHECKED,
  },
  {
    id: "mistral-5-flash",
    provider: "mistral",
    displayName: "Mistral 5 Flash",
    familyRole: "mid",
    inputPer1M: 0.21,
    outputPer1M: 0.6,
    caching: {
      readPer1M: 0.025,
      writePer1M: null,
      assumedWriteFraction: 0.05,
      minPrefixTokens: 64,
      ttlLabel: "automatic",
      description:
        "Automatic prefix caching (64-token blocks): cached reads $0.025/1M, no separate write fee documented.",
    },
    batch: {
      discountRate: 0.5,
      stacksWithCaching: false,
      description:
        "50% off standard rates via La Plateforme Batch API. Batch and prompt caching do not stack.",
    },
    contextWindow: 1_000_000,
    sourceUrl: "https://mistral.ai/pricing",
    dateChecked: DATE_CHECKED,
    notes: "Preview pricing.",
  },
  {
    id: "mistral-5-nano",
    provider: "mistral",
    displayName: "Mistral 5 Nano",
    familyRole: "small",
    inputPer1M: 0.105,
    outputPer1M: 0.3,
    caching: {
      readPer1M: 0.0125,
      writePer1M: null,
      assumedWriteFraction: 0.05,
      minPrefixTokens: 64,
      ttlLabel: "automatic",
      description:
        "Automatic prefix caching (64-token blocks): cached reads $0.0125/1M, no separate write fee documented.",
    },
    batch: {
      discountRate: 0.5,
      stacksWithCaching: false,
      description:
        "50% off standard rates via La Plateforme Batch API. Batch and prompt caching do not stack.",
    },
    contextWindow: 1_000_000,
    sourceUrl: "https://mistral.ai/pricing",
    dateChecked: DATE_CHECKED,
    notes: "Preview pricing.",
  },

  // ─── DeepSeek ──────────────────────────────────────────────────────────────
  // DeepSeek currently exposes 2 active API models (deepseek-chat & deepseek-reasoner are retired).
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    displayName: "DeepSeek V4 Pro",
    familyRole: "flagship",
    inputPer1M: 1.32, // Peak rate (conservative list price)
    outputPer1M: 3.96, // Peak rate
    caching: {
      readPer1M: 0.044, // Peak cache-hit rate (off-peak is $0.022/1M)
      writePer1M: null,
      assumedWriteFraction: 0.05,
      ttlLabel: "automatic disk",
      description:
        "Automatic disk context caching: peak cache hit $0.044/1M (off-peak $0.022/1M). No separate write fee.",
    },
    batch: "none",
    contextWindow: 1_000_000,
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    dateChecked: DATE_CHECKED,
    notes:
      "Peak rates used as list price; off-peak windows (outside 01:00–04:00 and 06:00–10:00 UTC Mon–Fri) are 50% off. No native Batch API.",
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    displayName: "DeepSeek Flash (V4.1)",
    familyRole: "small",
    inputPer1M: 0.3, // Peak rate (conservative list price)
    outputPer1M: 1.2, // Peak rate
    caching: {
      readPer1M: 0.006, // Peak cache-hit rate (off-peak is $0.003/1M)
      writePer1M: null,
      assumedWriteFraction: 0.05,
      ttlLabel: "automatic disk",
      description:
        "Automatic disk context caching: peak cache hit $0.006/1M (off-peak $0.003/1M). No separate write fee.",
    },
    batch: "none",
    contextWindow: 1_000_000,
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    dateChecked: DATE_CHECKED,
    notes:
      "Peak rates used as list price; off-peak windows are 50% off. No native Batch API.",
  },

  // ─── Groq (Hosted Open-Weight) ─────────────────────────────────────────────
  {
    id: "qwen/qwen3.8-27b",
    provider: "groq",
    displayName: "Qwen 3.8 27B (Groq)",
    familyRole: "flagship",
    inputPer1M: 0.8,
    outputPer1M: 4.0,
    caching: "none",
    batch: {
      discountRate: 0.5,
      stacksWithCaching: false,
      description:
        "50% off via Groq Batch API (24h window, /v1/chat/completions). Prompt caching is not supported on this model.",
    },
    contextWindow: 131_072,
    sourceUrl: "https://console.groq.com/docs/models",
    dateChecked: DATE_CHECKED,
    notes:
      "Verified 2026-12-20: Groq prompt caching is restricted to GPT-OSS models (not Qwen 3.8 27B); Groq Batch API supports Qwen 3.8 27B at 50% off.",
  },
  {
    id: "openai/gpt-oss-120b",
    provider: "groq",
    displayName: "GPT-OSS 120B (Groq)",
    familyRole: "mid",
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    caching: {
      readPer1M: 0.075, // 50% off input
      writePer1M: null,
      assumedWriteFraction: 0.05,
      ttlLabel: "2-hr volatile",
      description:
        "Automatic prompt caching (2-hr inactivity TTL): cached reads $0.075/1M (50% off). No write fee.",
    },
    batch: {
      discountRate: 0.5,
      stacksWithCaching: false,
      description:
        "50% off via Batch API (24h–7d window). Explicitly does NOT stack with prompt caching.",
    },
    contextWindow: 131_072,
    sourceUrl: "https://console.groq.com/docs/models",
    dateChecked: DATE_CHECKED,
  },
  {
    id: "openai/gpt-oss-20b",
    provider: "groq",
    displayName: "GPT-OSS 20B (Groq)",
    familyRole: "small",
    inputPer1M: 0.075,
    outputPer1M: 0.3,
    caching: {
      readPer1M: 0.0375, // 50% off input
      writePer1M: null,
      assumedWriteFraction: 0.05,
      ttlLabel: "2-hr volatile",
      description:
        "Automatic prompt caching (2-hr inactivity TTL): cached reads $0.0375/1M (50% off). No write fee.",
    },
    batch: {
      discountRate: 0.5,
      stacksWithCaching: false,
      description:
        "50% off via Batch API (24h–7d window). Explicitly does NOT stack with prompt caching.",
    },
    contextWindow: 131_072,
    sourceUrl: "https://console.groq.com/docs/models",
    dateChecked: DATE_CHECKED,
  },
];

export const MODEL_BY_ID: Record<string, ModelSpec> = Object.fromEntries(
  MODELS.map((m) => [m.id, m]),
);

export function getModelById(id: string): ModelSpec | undefined {
  return MODEL_BY_ID[id];
}

export function getModelsByProvider(provider: ProviderId): ModelSpec[] {
  return MODELS.filter((m) => m.provider === provider);
}

export const PROVIDER_LIST: ProviderInfo[] = Object.values(PROVIDERS);
