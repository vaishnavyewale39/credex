import { z } from "zod";
import { getModelById } from "@/lib/data/models";
import {
  providerIdSchema,
  qualityRequirementSchema,
  taskTypeSchema,
} from "@/lib/schemas/workload";

export const inferredFlagsSchema = z.object({
  provider: z.boolean(),
  modelId: z.boolean(),
  requestsPerMonth: z.boolean(),
  avgInputTokens: z.boolean(),
  avgOutputTokens: z.boolean(),
  taskType: z.boolean(),
  qualityRequirement: z.boolean(),
  repeatedPrefixShare: z.boolean(),
  batchableShare: z.boolean(),
});

export type InferredFlags = z.infer<typeof inferredFlagsSchema>;

export const intakeLineSchema = z
  .object({
    label: z.string().min(1).max(120),
    provider: providerIdSchema,
    modelId: z.string().min(1),
    requestsPerMonth: z.number().finite().min(0),
    avgInputTokens: z.number().finite().min(0),
    avgOutputTokens: z.number().finite().min(0),
    taskType: taskTypeSchema,
    qualityRequirement: qualityRequirementSchema,
    repeatedPrefixShare: z.number().finite().min(0).max(1),
    batchableShare: z.number().finite().min(0).max(1),
    inferred: inferredFlagsSchema,
  })
  .superRefine((line, ctx) => {
    const model = getModelById(line.modelId);
    if (!model) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["modelId"],
        message: `Unsupported model id returned by intake: "${line.modelId}"`,
      });
      return;
    }
    if (model.provider !== line.provider) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["modelId"],
        message: `Model "${line.modelId}" belongs to "${model.provider}", not "${line.provider}".`,
      });
    }
  });

export type IntakeLine = z.infer<typeof intakeLineSchema>;

export const intakePayloadSchema = z.object({
  lines: z.array(intakeLineSchema).min(1).max(10),
  confidence: z.number().finite().min(0).max(1),
  notes: z.string().max(600).optional(),
});

export type IntakePayload = z.infer<typeof intakePayloadSchema>;

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; issues: string[] };

export function validateIntakePayload(
  raw: unknown,
): ValidationResult<IntakePayload> {
  const parsed = intakePayloadSchema.safeParse(raw);
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }
  const issues = parsed.error.issues.map(
    (i) => `${i.path.join(".") || "root"}: ${i.message}`,
  );
  return {
    ok: false,
    error: "Intake output failed schema validation.",
    issues,
  };
}

export const intakeRequestSchema = z.object({
  description: z.string().trim().min(1, "Please describe your workload."),
});

export type IntakeErrorCode =
  | "DISABLED"
  | "INVALID_REQUEST"
  | "TOO_LONG"
  | "RATE_LIMITED"
  | "DAILY_CAP_REACHED"
  | "TIMEOUT"
  | "UPSTREAM_ERROR"
  | "INVALID_JSON"
  | "SCHEMA_INVALID";

export type IntakeApiResponse =
  | { ok: true; data: IntakePayload }
  | {
      ok: false;
      code: IntakeErrorCode;
      message: string;
      issues?: string[];
    };
