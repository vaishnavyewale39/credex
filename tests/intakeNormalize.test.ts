import { describe, expect, it } from "vitest";
import { normalizeIntakeOutput } from "@/lib/intake/normalize";
import { validateIntakePayload } from "@/lib/schemas/intake";

function makeRawPayload(lineOverrides: Record<string, unknown> = {}, topOverrides: Record<string, unknown> = {}) {
  return {
    lines: [
      {
        label: "Sample line",
        provider: "openai",
        modelId: "gpt-6.2-sol",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 400,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.4,
        batchableShare: 0.2,
        inferred: {
          provider: false,
          modelId: false,
          requestsPerMonth: false,
          avgInputTokens: false,
          avgOutputTokens: false,
          taskType: false,
          qualityRequirement: false,
          repeatedPrefixShare: false,
          batchableShare: false,
        },
        ...lineOverrides,
      },
    ],
    confidence: 0.8,
    notes: "All explicit.",
    ...topOverrides,
  };
}

describe("Intake deterministic post-validation normalizer", () => {
  it("clamps out-of-range shares and confidence to [0, 1]", () => {
    const raw = makeRawPayload(
      { repeatedPrefixShare: 1.4, batchableShare: -0.25 },
      { confidence: 2.5 },
    );

    const normalized = normalizeIntakeOutput(raw);
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) return;

    const validated = validateIntakePayload(normalized.data);
    expect(validated.ok).toBe(true);
    if (validated.ok) {
      expect(validated.data.confidence).toBe(1);
      expect(validated.data.lines[0]?.repeatedPrefixShare).toBe(1);
      expect(validated.data.lines[0]?.batchableShare).toBe(0);
    }
    expect(normalized.adjustments.length).toBeGreaterThanOrEqual(3);
  });

  it("rejects non-positive avgInputTokens and avgOutputTokens", () => {
    const zeroInput = normalizeIntakeOutput(makeRawPayload({ avgInputTokens: 0 }));
    expect(zeroInput.ok).toBe(false);
    if (!zeroInput.ok) {
      expect(zeroInput.issues.join(" ")).toMatch(/avgInputTokens/i);
    }

    const negOutput = normalizeIntakeOutput(makeRawPayload({ avgOutputTokens: -120 }));
    expect(negOutput.ok).toBe(false);
    if (!negOutput.ok) {
      expect(negOutput.issues.join(" ")).toMatch(/avgOutputTokens/i);
    }
  });

  it("maps unknown model ids to supported models and forces inferred flags", () => {
    const gpt4 = normalizeIntakeOutput(
      makeRawPayload({ provider: "openai", modelId: "GPT-4-class" }),
    );
    expect(gpt4.ok).toBe(true);
    if (!gpt4.ok) return;
    const v1 = validateIntakePayload(gpt4.data);
    expect(v1.ok).toBe(true);
    if (v1.ok) {
      expect(v1.data.lines[0]?.modelId).toBe("gpt-6.3-astra");
      expect(v1.data.lines[0]?.inferred.modelId).toBe(true);
    }

    const completelyUnknown = normalizeIntakeOutput(
      makeRawPayload({ provider: "acme", modelId: "ACME-Ultra-9000" }),
    );
    expect(completelyUnknown.ok).toBe(true);
    if (!completelyUnknown.ok) return;
    const v2 = validateIntakePayload(completelyUnknown.data);
    expect(v2.ok).toBe(true);
    if (v2.ok) {
      expect(v2.data.lines[0]?.provider).toBe("openai");
      expect(v2.data.lines[0]?.modelId).toBe("gpt-6.2-sol");
      expect(v2.data.lines[0]?.inferred.provider).toBe(true);
      expect(v2.data.lines[0]?.inferred.modelId).toBe(true);
    }
  });
});
