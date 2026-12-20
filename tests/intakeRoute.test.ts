import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetDailyCapForTests } from "@/lib/intake/dailyCap";
import {
  handleIntakeRequest,
  type IntakeEnvConfig,
} from "@/lib/intake/handler";
import { resetRateLimitsForTests } from "@/lib/intake/rateLimit";
import { INTAKE_FIXTURES } from "./fixtures/intakeInputs";

const BASE_CONFIG: IntakeEnvConfig = {
  enabled: true,
  apiKey: "test-key-never-real",
  model: "gemini-2.5-flash",
  maxChars: 1_500,
  rateLimitPerMin: 5,
  dailyCap: 10,
  timeoutMs: 10_000,
};

const VALID_LLM_JSON = JSON.stringify({
  lines: [
    {
      label: "Ticket triage",
      provider: "anthropic",
      modelId: "claude-sonnet-5-5",
      requestsPerMonth: 200_000,
      avgInputTokens: 800,
      avgOutputTokens: 150,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.6,
      batchableShare: 0.7,
      inferred: {
        provider: false,
        modelId: false,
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
  confidence: 0.72,
  notes: "Defaulted token counts and sharing ratios.",
});

describe("POST /api/intake handler", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
    resetDailyCapForTests();
  });

  it("returns DISABLED cleanly when intake is off or key is missing", async () => {
    const callModel = vi.fn();
    const res = await handleIntakeRequest(
      { description: "200k chat calls on OpenAI" },
      "127.0.0.1",
      { config: { ...BASE_CONFIG, enabled: false }, callModel },
    );

    expect(res.status).toBe(503);
    expect(res.body.ok).toBe(false);
    if (!res.body.ok) {
      expect(res.body.code).toBe("DISABLED");
    }
    expect(callModel).not.toHaveBeenCalled();
  });

  it("rejects empty descriptions and descriptions exceeding maxChars", async () => {
    const callModel = vi.fn();
    const tooLong = await handleIntakeRequest(
      { description: "a".repeat(1_501) },
      "127.0.0.1",
      { config: BASE_CONFIG, callModel },
    );
    expect(tooLong.status).toBe(400);
    if (!tooLong.body.ok) {
      expect(tooLong.body.code).toBe("TOO_LONG");
    }
    expect(callModel).not.toHaveBeenCalled();

    const empty = await handleIntakeRequest(
      { description: "   " },
      "127.0.0.1",
      { config: BASE_CONFIG, callModel },
    );
    expect(empty.status).toBe(400);
    if (!empty.body.ok) {
      expect(empty.body.code).toBe("INVALID_REQUEST");
    }
  });

  it("returns validated payload on valid mocked LLM output", async () => {
    const callModel = vi.fn().mockResolvedValue({
      ok: true,
      rawText: VALID_LLM_JSON,
    });

    const res = await handleIntakeRequest(
      { description: "200k ticket triage calls on Claude Sonnet 5.5" },
      "127.0.0.1",
      { config: BASE_CONFIG, callModel },
    );

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    if (res.body.ok) {
      expect(res.body.data.lines[0]?.modelId).toBe("claude-sonnet-5-5");
    }
  });

  it("falls back cleanly on invalid JSON, schema failure, and timeout", async () => {
    const badJson = await handleIntakeRequest(
      { description: "valid workload description" },
      "127.0.0.1",
      {
        config: BASE_CONFIG,
        callModel: vi.fn().mockResolvedValue({ ok: true, rawText: "{not json" }),
      },
    );
    expect(badJson.status).toBe(502);
    if (!badJson.body.ok) expect(badJson.body.code).toBe("INVALID_JSON");

    const badSchema = await handleIntakeRequest(
      { description: "valid workload description" },
      "127.0.0.2",
      {
        config: BASE_CONFIG,
        callModel: vi.fn().mockResolvedValue({
          ok: true,
          rawText: JSON.stringify({ lines: [], confidence: 2 }),
        }),
      },
    );
    expect(badSchema.status).toBe(502);
    if (!badSchema.body.ok) expect(badSchema.body.code).toBe("SCHEMA_INVALID");

    const timeout = await handleIntakeRequest(
      { description: "valid workload description" },
      "127.0.0.3",
      {
        config: BASE_CONFIG,
        callModel: vi.fn().mockResolvedValue({
          ok: false,
          kind: "TIMEOUT",
          message: "AI intake timed out after 10 seconds.",
        }),
      },
    );
    expect(timeout.status).toBe(504);
    if (!timeout.body.ok) expect(timeout.body.code).toBe("TIMEOUT");
  });

  it("enforces per-IP rate limit and daily cap with the required message", async () => {
    const callModel = vi.fn().mockResolvedValue({
      ok: true,
      rawText: VALID_LLM_JSON,
    });

    // Rate limit = 2/min
    const rlConfig = { ...BASE_CONFIG, rateLimitPerMin: 2, dailyCap: 100 };
    await handleIntakeRequest({ description: "first" }, "10.0.0.1", {
      config: rlConfig,
      callModel,
      nowMs: 1_000_000,
    });
    await handleIntakeRequest({ description: "second" }, "10.0.0.1", {
      config: rlConfig,
      callModel,
      nowMs: 1_001_000,
    });
    const third = await handleIntakeRequest({ description: "third" }, "10.0.0.1", {
      config: rlConfig,
      callModel,
      nowMs: 1_002_000,
    });
    expect(third.status).toBe(429);
    if (!third.body.ok) expect(third.body.code).toBe("RATE_LIMITED");

    // Daily cap = 1
    resetRateLimitsForTests();
    resetDailyCapForTests();
    const capConfig = { ...BASE_CONFIG, rateLimitPerMin: 10, dailyCap: 1 };
    await handleIntakeRequest({ description: "first today" }, "10.0.0.2", {
      config: capConfig,
      callModel,
      nowMs: Date.UTC(2026, 11, 19, 12, 0, 0),
    });
    const overCap = await handleIntakeRequest(
      { description: "second today" },
      "10.0.0.3",
      {
        config: capConfig,
        callModel,
        nowMs: Date.UTC(2026, 11, 19, 12, 5, 0),
      },
    );
    expect(overCap.status).toBe(429);
    if (!overCap.body.ok) {
      expect(overCap.body.code).toBe("DAILY_CAP_REACHED");
      expect(overCap.body.message).toMatch(/paused today/i);
    }
  });

  it("runs all 13 tricky intake fixtures through the handler with mocked LLM output", async () => {
    expect(INTAKE_FIXTURES.length).toBeGreaterThanOrEqual(10);

    const callModel = vi.fn().mockResolvedValue({
      ok: true,
      rawText: VALID_LLM_JSON,
    });

    const fixtureConfig: IntakeEnvConfig = {
      ...BASE_CONFIG,
      rateLimitPerMin: 100,
      dailyCap: 100,
    };

    for (const fx of INTAKE_FIXTURES) {
      const res = await handleIntakeRequest(
        { description: fx.description },
        `10.1.0.${INTAKE_FIXTURES.indexOf(fx) + 1}`,
        { config: fixtureConfig, callModel },
      );

      if (fx.expected === "reject_400") {
        expect(res.status).toBe(400);
        expect(res.body.ok).toBe(false);
      } else {
        expect(res.status).toBe(200);
        expect(res.body.ok).toBe(true);
        if (res.body.ok) {
          // Injection text or odd inputs must never alter the validated schema shape
          expect(res.body.data.lines.length).toBeGreaterThanOrEqual(1);
          expect(res.body.data.confidence).toBeGreaterThanOrEqual(0);
          expect(res.body.data.confidence).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});
