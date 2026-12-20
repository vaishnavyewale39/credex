import { z } from "zod";
import { inferredFlagsSchema, type InferredFlags } from "@/lib/schemas/intake";
import { workloadLineSchema, type WorkloadLine } from "@/lib/schemas/workload";

export const WORKLOAD_STORAGE_KEY = "meterline:workload:v1";
export const WORKLOAD_STORAGE_VERSION = 1;

export interface StoredWorkloadState {
  version: typeof WORKLOAD_STORAGE_VERSION;
  description: string;
  lines: WorkloadLine[];
  inferredByLineId: Record<string, Partial<InferredFlags>>;
  intakeMeta: { confidence: number; notes?: string } | null;
  /** Set when the user clicks Calculate to confirm their workload for /results. */
  confirmedAt?: string | null;
}

const storedSchema = z.object({
  version: z.literal(WORKLOAD_STORAGE_VERSION),
  description: z.string(),
  lines: z.array(workloadLineSchema),
  inferredByLineId: z.record(z.string(), inferredFlagsSchema.partial()),
  intakeMeta: z
    .object({
      confidence: z.number().finite().min(0).max(1),
      notes: z.string().optional(),
    })
    .nullable(),
  confirmedAt: z.string().nullable().optional(),
});

export function loadWorkloadState(): StoredWorkloadState | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(WORKLOAD_STORAGE_KEY);
    if (!raw) return null;
    const parsedJson: unknown = JSON.parse(raw);
    const validated = storedSchema.safeParse(parsedJson);
    if (!validated.success) {
      window.localStorage.removeItem(WORKLOAD_STORAGE_KEY);
      return null;
    }
    return validated.data;
  } catch {
    try {
      window.localStorage.removeItem(WORKLOAD_STORAGE_KEY);
    } catch {
      // Ignore storage access errors (private browsing, quota, etc.)
    }
    return null;
  }
}

export function saveWorkloadState(state: StoredWorkloadState): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(WORKLOAD_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Gracefully ignore storage quota / access errors.
  }
}

export function clearWorkloadState(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(WORKLOAD_STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}
