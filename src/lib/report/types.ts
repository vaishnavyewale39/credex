import type { OptimizationResult } from "@/lib/engine";
import type { WorkloadLine } from "@/lib/schemas/workload";

export const REPORT_SCHEMA_VERSION = 1 as const;

/**
 * Serializable optimization report.
 * Contains NO personal data (no email, company, or user identifiers)
 * so Day 4 can persist and share it safely.
 */
export interface Report {
  version: typeof REPORT_SCHEMA_VERSION;
  engineVersion: string;
  pricesCheckedAt: string;
  createdAt: string;
  inputLines: WorkloadLine[];
  output: OptimizationResult;
}
