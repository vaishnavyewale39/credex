/**
 * Quality tiers per task type and assumed routing splits.
 *
 * Tier 1 = Frontier (highest reasoning / coding / agentic reliability)
 * Tier 2 = Strong (production workhorse, balanced intelligence & cost)
 * Tier 3 = Capable-small (high-volume, extraction, simple chat/summarisation)
 *
 * See MODEL_TIERS.md for benchmark / documentation links and judgment notes.
 * Every placement marked TODO in MODEL_TIERS.md reflects engineering judgment
 * awaiting a task-specific public benchmark link.
 */

export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarisation"
  | "code_generation"
  | "rag_qa"
  | "agentic";

export type QualityRequirement =
  | "must_stay_frontier"
  | "good_enough"
  | "cheapest_that_works";

/** 1 = frontier, 2 = strong, 3 = capable-small. Lower number = higher quality. */
export type QualityTier = 1 | 2 | 3;

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Chat / Assistant",
  classification_extraction: "Classification / Extraction",
  summarisation: "Summarisation",
  code_generation: "Code Generation",
  rag_qa: "RAG Q&A",
  agentic: "Agentic / Tool-use",
};

export const QUALITY_REQ_LABELS: Record<QualityRequirement, string> = {
  must_stay_frontier: "Must stay frontier (Tier 1)",
  good_enough: "Good enough (Tier 2+)",
  cheapest_that_works: "Cheapest that works (Tier 3+)",
};

export const MAX_ALLOWED_TIER: Record<QualityRequirement, QualityTier> = {
  must_stay_frontier: 1,
  good_enough: 2,
  cheapest_that_works: 3,
};

/**
 * Assumed share of requests (0–1) that a lightweight router can safely send
 * to the provider's smallest model while keeping the rest on the current model.
 *
 * Conservative defaults grounded in task variance:
 * - classification_extraction (0.75): most labels/extractions are short & unambiguous.
 * - summarisation (0.55): routine docs route well; dense multi-doc needs stronger models.
 * - chat (0.45): greetings/FAQs/follow-ups are easy; complex turns stay on current model.
 * - rag_qa (0.40): direct-fact lookups route well; synthesis/multi-hop stays up.
 * - code_generation (0.25): boilerplate/autocomplete routes; architecture/debugging stays up.
 * - agentic (0.10): multi-step tool chains compound errors; only trivial sub-calls route down.
 */
export const ROUTING_SPLIT_BY_TASK: Record<
  TaskType,
  { smallModelShare: number; rationale: string }
> = {
  classification_extraction: {
    smallModelShare: 0.75,
    rationale:
      "Most classification and structured extraction items are unambiguous and well-handled by small models; only edge/ambiguous items escalate.",
  },
  summarisation: {
    smallModelShare: 0.55,
    rationale:
      "Routine single-document summaries route cleanly to small models; long or high-stakes synthesis remains on the primary model.",
  },
  chat: {
    smallModelShare: 0.45,
    rationale:
      "Short greetings, clarifications, and FAQ turns route safely; complex reasoning or nuanced tone stays on the primary model.",
  },
  rag_qa: {
    smallModelShare: 0.4,
    rationale:
      "Direct fact retrieval with clear retrieved context routes down; multi-hop synthesis and low-confidence retrievals stay up.",
  },
  code_generation: {
    smallModelShare: 0.25,
    rationale:
      "Only simple edits, formatting, and boilerplate route to small models; non-trivial generation and debugging remain on the primary model.",
  },
  agentic: {
    smallModelShare: 0.1,
    rationale:
      "Multi-step tool-use errors compound quickly, so only trivial routing/guardrail sub-calls safely move to small models.",
  },
};

/**
 * Per-model quality tier for each task type.
 * Values are 1 (frontier), 2 (strong), or 3 (capable-small).
 */
export const MODEL_TIERS: Record<string, Record<TaskType, QualityTier>> = {
  // OpenAI
  "gpt-6.3-astra": {
    chat: 1,
    classification_extraction: 1,
    summarisation: 1,
    code_generation: 1,
    rag_qa: 1,
    agentic: 1,
  },
  "gpt-6.2-sol": {
    chat: 1,
    classification_extraction: 1,
    summarisation: 1,
    code_generation: 2,
    rag_qa: 2,
    agentic: 2,
  },
  "gpt-6-luna": {
    chat: 3,
    classification_extraction: 3,
    summarisation: 3,
    code_generation: 3,
    rag_qa: 3,
    agentic: 3,
  },

  // Anthropic
  "claude-fable-5-2": {
    chat: 1,
    classification_extraction: 1,
    summarisation: 1,
    code_generation: 1,
    rag_qa: 1,
    agentic: 1,
  },
  "claude-opus-5-5": {
    chat: 1,
    classification_extraction: 1,
    summarisation: 1,
    code_generation: 1,
    rag_qa: 1,
    agentic: 1,
  },
  "claude-sonnet-5-5": {
    chat: 2,
    classification_extraction: 2,
    summarisation: 2,
    code_generation: 2,
    rag_qa: 2,
    agentic: 2,
  },
  "claude-haiku-5-5": {
    chat: 3,
    classification_extraction: 3,
    summarisation: 3,
    code_generation: 3,
    rag_qa: 3,
    agentic: 3,
  },

  // Google Gemini
  "gemini-4-carbon": {
    chat: 1,
    classification_extraction: 1,
    summarisation: 1,
    code_generation: 1,
    rag_qa: 1,
    agentic: 1,
  },
  "gemini-4-hydrogen": {
    chat: 2,
    classification_extraction: 2,
    summarisation: 2,
    code_generation: 2,
    rag_qa: 2,
    agentic: 2,
  },
  "gemini-3.5-flash-lite": {
    chat: 3,
    classification_extraction: 3,
    summarisation: 3,
    code_generation: 3,
    rag_qa: 3,
    agentic: 3,
  },

  // Mistral
  "mistral-large-4": {
    chat: 2,
    classification_extraction: 2,
    summarisation: 2,
    code_generation: 2,
    rag_qa: 2,
    agentic: 2,
  },
  "mistral-5-flash": {
    chat: 2,
    classification_extraction: 2,
    summarisation: 2,
    code_generation: 3,
    rag_qa: 2,
    agentic: 3,
  },
  "mistral-5-nano": {
    chat: 3,
    classification_extraction: 3,
    summarisation: 3,
    code_generation: 3,
    rag_qa: 3,
    agentic: 3,
  },

  // DeepSeek
  "deepseek-v4-pro": {
    chat: 2,
    classification_extraction: 2,
    summarisation: 2,
    code_generation: 1,
    rag_qa: 2,
    agentic: 2,
  },
  "deepseek-flash": {
    chat: 3,
    classification_extraction: 2,
    summarisation: 2,
    code_generation: 3,
    rag_qa: 3,
    agentic: 3,
  },

  // Groq (Open-Weight)
  "qwen/qwen3.8-27b": {
    chat: 2,
    classification_extraction: 2,
    summarisation: 2,
    code_generation: 2,
    rag_qa: 2,
    agentic: 3,
  },
  "openai/gpt-oss-120b": {
    chat: 2,
    classification_extraction: 2,
    summarisation: 2,
    code_generation: 2,
    rag_qa: 2,
    agentic: 3,
  },
  "openai/gpt-oss-20b": {
    chat: 3,
    classification_extraction: 3,
    summarisation: 3,
    code_generation: 3,
    rag_qa: 3,
    agentic: 3,
  },
};

export function getModelTier(modelId: string, taskType: TaskType): QualityTier {
  const entry = MODEL_TIERS[modelId];
  if (!entry) {
    return 3;
  }
  return entry[taskType];
}

export function getTierLabel(tier: QualityTier): string {
  switch (tier) {
    case 1:
      return "Tier 1 (Frontier)";
    case 2:
      return "Tier 2 (Strong)";
    case 3:
      return "Tier 3 (Capable-small)";
  }
}
