import { getModelById, getModelsByProvider, type ProviderId } from "@/lib/data/models";

const VALID_PROVIDERS = new Set<ProviderId>([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
]);

function clamp01(value: unknown): number | unknown {
  if (typeof value !== "number" || !Number.isFinite(value)) return value;
  return Math.max(0, Math.min(1, value));
}

function mapUnknownModel(
  rawProvider: unknown,
  rawModelId: unknown,
): { provider: ProviderId; modelId: string; providerWasMapped: boolean } {
  const providerStr = typeof rawProvider === "string" ? rawProvider.toLowerCase() : "";
  const modelStr = typeof rawModelId === "string" ? rawModelId.toLowerCase() : "";
  const combined = `${providerStr} ${modelStr}`;

  // Keyword mapping for common vague/legacy names
  if (modelStr.includes("gpt-4o-mini") || modelStr.includes("gpt-4-mini") || (combined.includes("openai") && modelStr.includes("mini"))) {
    return { provider: "openai", modelId: "gpt-6-luna", providerWasMapped: !VALID_PROVIDERS.has(providerStr as ProviderId) };
  }
  if (modelStr.includes("gpt-4") || modelStr.includes("o1") || modelStr.includes("o3")) {
    return { provider: "openai", modelId: "gpt-6.3-astra", providerWasMapped: providerStr !== "openai" };
  }
  if (modelStr.includes("haiku")) {
    return { provider: "anthropic", modelId: "claude-haiku-5-5", providerWasMapped: providerStr !== "anthropic" };
  }
  if (modelStr.includes("sonnet")) {
    return { provider: "anthropic", modelId: "claude-sonnet-5-5", providerWasMapped: providerStr !== "anthropic" };
  }
  if (modelStr.includes("opus") || modelStr.includes("claude")) {
    return { provider: "anthropic", modelId: "claude-opus-5-5", providerWasMapped: providerStr !== "anthropic" };
  }
  if (modelStr.includes("flash-lite") || modelStr.includes("lite")) {
    return { provider: "google", modelId: "gemini-3.5-flash-lite", providerWasMapped: providerStr !== "google" };
  }
  if (modelStr.includes("gemini") && modelStr.includes("flash")) {
    return { provider: "google", modelId: "gemini-4-hydrogen", providerWasMapped: providerStr !== "google" };
  }
  if (modelStr.includes("gemini")) {
    return { provider: "google", modelId: "gemini-4-carbon", providerWasMapped: providerStr !== "google" };
  }
  if (modelStr.includes("deepseek") && modelStr.includes("flash")) {
    return { provider: "deepseek", modelId: "deepseek-flash", providerWasMapped: providerStr !== "deepseek" };
  }
  if (modelStr.includes("deepseek")) {
    return { provider: "deepseek", modelId: "deepseek-v4-pro", providerWasMapped: providerStr !== "deepseek" };
  }
  if (modelStr.includes("mistral") && (modelStr.includes("small") || modelStr.includes("nano"))) {
    return { provider: "mistral", modelId: "mistral-5-nano", providerWasMapped: providerStr !== "mistral" };
  }
  if (modelStr.includes("mistral") && (modelStr.includes("medium") || modelStr.includes("flash"))) {
    return { provider: "mistral", modelId: "mistral-5-flash", providerWasMapped: providerStr !== "mistral" };
  }
  if (modelStr.includes("mistral")) {
    return { provider: "mistral", modelId: "mistral-large-4", providerWasMapped: providerStr !== "mistral" };
  }
  if (modelStr.includes("qwen")) {
    return { provider: "groq", modelId: "qwen/qwen3.8-27b", providerWasMapped: providerStr !== "groq" };
  }
  if (modelStr.includes("llama") && modelStr.includes("8b")) {
    return { provider: "groq", modelId: "openai/gpt-oss-20b", providerWasMapped: providerStr !== "groq" };
  }
  if (modelStr.includes("llama")) {
    return { provider: "groq", modelId: "openai/gpt-oss-120b", providerWasMapped: providerStr !== "groq" };
  }

  // Fallback to mid-tier model on the stated provider if valid, otherwise OpenAI mid-tier
  if (VALID_PROVIDERS.has(providerStr as ProviderId)) {
    const p = providerStr as ProviderId;
    const providerModels = getModelsByProvider(p);
    const mid = providerModels.find((m) => m.familyRole === "mid") ?? providerModels[0];
    if (mid) {
      return { provider: p, modelId: mid.id, providerWasMapped: false };
    }
  }

  return { provider: "openai", modelId: "gpt-6.2-sol", providerWasMapped: true };
}

export type NormalizeResult =
  | { ok: true; data: unknown; adjustments: string[] }
  | { ok: false; error: string; issues: string[] };

/**
 * Deterministic post-validation sanitizer applied to raw LLM intake JSON
 * before strict Zod validation:
 * 1. Clamps `repeatedPrefixShare`, `batchableShare`, and `confidence` to `[0, 1]`.
 * 2. Rejects non-positive token counts (`avgInputTokens <= 0` or `avgOutputTokens <= 0`).
 * 3. Maps unknown or mismatched model IDs to a supported model and forces `inferred.modelId = true`
 *    (plus `inferred.provider = true` if the provider was mapped).
 */
export function normalizeIntakeOutput(raw: unknown): NormalizeResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: true, data: raw, adjustments: [] };
  }

  const obj = raw as Record<string, unknown>;
  const adjustments: string[] = [];
  const tokenIssues: string[] = [];

  const nextConfidence = clamp01(obj.confidence);
  if (
    typeof obj.confidence === "number" &&
    typeof nextConfidence === "number" &&
    nextConfidence !== obj.confidence
  ) {
    adjustments.push(`Clamped confidence from ${obj.confidence} to ${nextConfidence}.`);
  }

  if (!Array.isArray(obj.lines)) {
    return {
      ok: true,
      data: { ...obj, confidence: nextConfidence },
      adjustments,
    };
  }

  const nextLines = obj.lines.map((entry, idx) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return entry;
    }
    const line = { ...(entry as Record<string, unknown>) };

    // 1. Reject non-positive token counts explicitly
    for (const tokenField of ["avgInputTokens", "avgOutputTokens"] as const) {
      const v = line[tokenField];
      if (typeof v === "number" && Number.isFinite(v) && v <= 0) {
        tokenIssues.push(`lines.${idx}.${tokenField}: must be greater than 0 (got ${v}).`);
      }
    }

    // 2. Clamp share fields to [0, 1]
    for (const shareField of ["repeatedPrefixShare", "batchableShare"] as const) {
      const v = line[shareField];
      const clamped = clamp01(v);
      if (typeof v === "number" && typeof clamped === "number" && clamped !== v) {
        line[shareField] = clamped;
        adjustments.push(`Clamped lines.${idx}.${shareField} from ${v} to ${clamped}.`);
      }
    }

    // 3. Map unknown or mismatched model IDs and flag inferred
    const knownModel =
      typeof line.modelId === "string" ? getModelById(line.modelId) : undefined;
    const providerMatches =
      knownModel !== undefined && line.provider === knownModel.provider;

    if (!knownModel || !providerMatches) {
      const mapped = mapUnknownModel(line.provider, line.modelId);
      const originalModel = String(line.modelId ?? "<missing>");
      line.provider = mapped.provider;
      line.modelId = mapped.modelId;

      if (line.inferred && typeof line.inferred === "object" && !Array.isArray(line.inferred)) {
        line.inferred = {
          ...(line.inferred as Record<string, unknown>),
          modelId: true,
          ...(mapped.providerWasMapped ? { provider: true } : {}),
        };
      }
      adjustments.push(
        `Mapped unknown/mismatched model "${originalModel}" on lines.${idx} to ${mapped.provider}/${mapped.modelId} (marked inferred).`,
      );
    }

    return line;
  });

  if (tokenIssues.length > 0) {
    return {
      ok: false,
      error: "Intake output contained non-positive token counts.",
      issues: tokenIssues,
    };
  }

  return {
    ok: true,
    data: {
      ...obj,
      confidence: nextConfidence,
      lines: nextLines,
    },
    adjustments,
  };
}
