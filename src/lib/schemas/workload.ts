import { z } from "zod";
import { getModelById, type ProviderId } from "@/lib/data/models";

export const providerIdSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
]) satisfies z.ZodType<ProviderId>;

export const taskTypeSchema = z.enum([
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic",
]);

export const qualityRequirementSchema = z.enum([
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
]);

export const workloadLineSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().max(120).optional(),
    provider: providerIdSchema,
    modelId: z.string().min(1),
    requestsPerMonth: z.number().finite().min(0),
    avgInputTokens: z.number().finite().min(0),
    avgOutputTokens: z.number().finite().min(0),
    taskType: taskTypeSchema,
    qualityRequirement: qualityRequirementSchema,
    repeatedPrefixShare: z.number().finite().min(0).max(1),
    batchableShare: z.number().finite().min(0).max(1),
  })
  .superRefine((line, ctx) => {
    const model = getModelById(line.modelId);
    if (!model) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["modelId"],
        message: `Unknown model id: "${line.modelId}"`,
      });
      return;
    }
    if (model.provider !== line.provider) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["modelId"],
        message: `Model "${line.modelId}" belongs to provider "${model.provider}", not "${line.provider}".`,
      });
    }
  });

export type WorkloadLine = z.infer<typeof workloadLineSchema>;

export const workloadListSchema = z.array(workloadLineSchema).min(1);
