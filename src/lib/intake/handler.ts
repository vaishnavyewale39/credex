import { consumeDailyCap } from "@/lib/intake/dailyCap";
import {
  callGeminiForIntake,
  type GeminiCallResult,
} from "@/lib/intake/geminiClient";
import { normalizeIntakeOutput } from "@/lib/intake/normalize";
import { checkRateLimit } from "@/lib/intake/rateLimit";
import {
  intakeRequestSchema,
  validateIntakePayload,
  type IntakeApiResponse,
} from "@/lib/schemas/intake";

export interface IntakeEnvConfig {
  enabled: boolean;
  apiKey: string;
  model: string;
  maxChars: number;
  rateLimitPerMin: number;
  dailyCap: number;
  timeoutMs: number;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

export function readIntakeEnv(): IntakeEnvConfig {
  const apiKey = (process.env.GEMINI_API_KEY ?? "").trim();
  const enabledFlag = (process.env.INTAKE_ENABLED ?? "false").toLowerCase();
  const enabled = enabledFlag === "true" && apiKey.length > 0;
  const model = (process.env.GEMINI_MODEL ?? "").trim() || "gemini-2.5-flash";

  return {
    enabled,
    apiKey,
    model,
    maxChars: parsePositiveInt(process.env.INTAKE_MAX_CHARS, 1_500),
    rateLimitPerMin: parsePositiveInt(process.env.INTAKE_RATE_LIMIT_PER_MIN, 10),
    dailyCap: parsePositiveInt(process.env.INTAKE_DAILY_CAP, 200),
    timeoutMs: parsePositiveInt(process.env.INTAKE_TIMEOUT_MS, 10_000),
  };
}

export interface IntakeHandlerDeps {
  config: IntakeEnvConfig;
  callModel: (params: {
    description: string;
    apiKey: string;
    model: string;
    timeoutMs: number;
  }) => Promise<GeminiCallResult>;
  nowMs?: number;
}

export async function handleIntakeRequest(
  rawBody: unknown,
  clientIp: string,
  deps: IntakeHandlerDeps,
): Promise<{ status: number; body: IntakeApiResponse }> {
  const { config, callModel, nowMs } = deps;

  if (!config.enabled || !config.apiKey) {
    return {
      status: 503,
      body: {
        ok: false,
        code: "DISABLED",
        message:
          "AI intake is currently disabled. Please fill in your workload manually below.",
      },
    };
  }

  const parsedReq = intakeRequestSchema.safeParse(rawBody);
  if (!parsedReq.success) {
    return {
      status: 400,
      body: {
        ok: false,
        code: "INVALID_REQUEST",
        message: "Please enter a short description of your LLM workload.",
      },
    };
  }

  const { description } = parsedReq.data;
  if (description.length > config.maxChars) {
    return {
      status: 400,
      body: {
        ok: false,
        code: "TOO_LONG",
        message: `Description is too long (${description.length} characters). Please keep it under ${config.maxChars} characters.`,
      },
    };
  }

  const rate = checkRateLimit(clientIp, config.rateLimitPerMin, nowMs);
  if (!rate.allowed) {
    return {
      status: 429,
      body: {
        ok: false,
        code: "RATE_LIMITED",
        message:
          "Too many AI intake requests from your connection. Please wait a minute or use the manual form.",
      },
    };
  }

  const cap = consumeDailyCap(config.dailyCap, nowMs);
  if (!cap.allowed) {
    return {
      status: 429,
      body: {
        ok: false,
        code: "DAILY_CAP_REACHED",
        message: "AI intake is paused today, use the manual form.",
      },
    };
  }

  const llmResult = await callModel({
    description,
    apiKey: config.apiKey,
    model: config.model,
    timeoutMs: config.timeoutMs,
  });

  if (!llmResult.ok) {
    return {
      status: llmResult.kind === "TIMEOUT" ? 504 : 502,
      body: {
        ok: false,
        code: llmResult.kind,
        message: llmResult.message,
      },
    };
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(llmResult.rawText);
  } catch {
    return {
      status: 502,
      body: {
        ok: false,
        code: "INVALID_JSON",
        message:
          "AI intake returned unreadable output. Please fill in the manual form.",
      },
    };
  }

  const normalized = normalizeIntakeOutput(decoded);
  if (!normalized.ok) {
    return {
      status: 502,
      body: {
        ok: false,
        code: "SCHEMA_INVALID",
        message:
          "AI intake returned invalid token counts. Please fill in the manual form.",
        issues: normalized.issues,
      },
    };
  }

  const validated = validateIntakePayload(normalized.data);
  if (!validated.ok) {
    return {
      status: 502,
      body: {
        ok: false,
        code: "SCHEMA_INVALID",
        message:
          "AI intake output did not match the expected workload format. Please fill in the manual form.",
        issues: validated.issues,
      },
    };
  }

  return {
    status: 200,
    body: {
      ok: true,
      data: validated.data,
    },
  };
}

export function getDefaultIntakeDeps(): IntakeHandlerDeps {
  return {
    config: readIntakeEnv(),
    callModel: callGeminiForIntake,
  };
}
