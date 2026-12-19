import { describe, expect, it } from "vitest";
import { validateIntakePayload } from "@/lib/schemas/intake";

const VALID_PAYLOAD = {
  lines: [
    {
      label: "Support chatbot",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 150_000,
      avgInputTokens: 1_500,
      avgOutputTokens: 400,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.4,
      batchableShare: 0.0,
      inferred: {
        provider: false,
        modelId: true,
        requestsPerMonth: false,
        avgInputTokens: true,
        avgOutputTokens: true,
        taskType: false,
        qualityRequirement: true,
        repeatedPrefixShare: true,
        batchableShare: true,
      },
    },
  ],
  confidence: 0.7,
  notes: "Mapped 'GPT-4-class' to gpt-6.3-astra and defaulted token counts.",
};

describe("Intake Zod schema", () => {
  it("accepts a valid structured intake payload", () => {
    const res = validateIntakePayload(VALID_PAYLOAD);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.lines).toHaveLength(1);
      expect(res.data.confidence).toBe(0.7);
      expect(res.data.lines[0]?.inferred.modelId).toBe(true);
    }
  });

  it("rejects missing required fields and negative numeric values", () => {
    const missingLineField = {
      ...VALID_PAYLOAD,
      lines: [
        {
          ...VALID_PAYLOAD.lines[0],
          inferred: undefined,
        },
      ],
    };
    const r1 = validateIntakePayload(missingLineField);
    expect(r1.ok).toBe(false);
    if (!r1.ok) {
      expect(r1.issues.length).toBeGreaterThan(0);
    }

    const negativeRequests = {
      ...VALID_PAYLOAD,
      lines: [
        {
          ...VALID_PAYLOAD.lines[0],
          requestsPerMonth: -100,
          avgInputTokens: -5,
        },
      ],
    };
    const r2 = validateIntakePayload(negativeRequests);
    expect(r2.ok).toBe(false);
  });

  it("rejects out-of-range shares, confidence, and unsupported model ids", () => {
    const badPrefixShare = {
      ...VALID_PAYLOAD,
      lines: [
        {
          ...VALID_PAYLOAD.lines[0],
          repeatedPrefixShare: 1.4,
        },
      ],
    };
    expect(validateIntakePayload(badPrefixShare).ok).toBe(false);

    const badBatchShare = {
      ...VALID_PAYLOAD,
      lines: [
        {
          ...VALID_PAYLOAD.lines[0],
          batchableShare: -0.1,
        },
      ],
    };
    expect(validateIntakePayload(badBatchShare).ok).toBe(false);

    const badConfidence = {
      ...VALID_PAYLOAD,
      confidence: 1.5,
    };
    expect(validateIntakePayload(badConfidence).ok).toBe(false);

    const unknownModel = {
      ...VALID_PAYLOAD,
      lines: [
        {
          ...VALID_PAYLOAD.lines[0],
          modelId: "gpt-99-fake",
        },
      ],
    };
    expect(validateIntakePayload(unknownModel).ok).toBe(false);
  });
});
