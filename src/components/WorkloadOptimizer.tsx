"use client";

import { useEffect, useState } from "react";
import { optimizeWorkload, type OptimizationResult } from "@/lib/engine";
import type { InferredFlags, IntakeApiResponse } from "@/lib/schemas/intake";
import { workloadListSchema, type WorkloadLine } from "@/lib/schemas/workload";
import {
  clearWorkloadState,
  loadWorkloadState,
  saveWorkloadState,
  WORKLOAD_STORAGE_VERSION,
} from "@/lib/storage/workloadStorage";
import { CalculationPreview } from "@/components/CalculationPreview";
import { WorkloadLineRow } from "@/components/WorkloadLineRow";

const MAX_INTAKE_CHARS = 1_500;

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `line-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyLine(): WorkloadLine {
  return {
    id: makeId(),
    label: "",
    provider: "openai",
    modelId: "gpt-6.2-sol",
    requestsPerMonth: 100_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 400,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.4,
    batchableShare: 0,
  };
}

export function WorkloadOptimizer() {
  const [hydrated, setHydrated] = useState(false);
  const [description, setDescription] = useState("");
  const [lines, setLines] = useState<WorkloadLine[]>([]);
  const [inferredByLineId, setInferredByLineId] = useState<
    Record<string, Partial<InferredFlags>>
  >({});
  const [intakeMeta, setIntakeMeta] = useState<{
    confidence: number;
    notes?: string;
  } | null>(null);
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<
    Record<string, Record<string, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<OptimizationResult | null>(null);

  // Hydrate safely from localStorage on client mount
  useEffect(() => {
    const stored = loadWorkloadState();
    if (stored) {
      setDescription(stored.description);
      setLines(stored.lines);
      setInferredByLineId(stored.inferredByLineId);
      setIntakeMeta(stored.intakeMeta);
    }
    setHydrated(true);
  }, []);

  // Persist changes to versioned localStorage key after hydration
  useEffect(() => {
    if (!hydrated) return;
    saveWorkloadState({
      version: WORKLOAD_STORAGE_VERSION,
      description,
      lines,
      inferredByLineId,
      intakeMeta,
    });
  }, [hydrated, description, lines, inferredByLineId, intakeMeta]);

  async function handleIntakeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIntakeError(null);
    setFormError(null);
    setResult(null);

    const trimmed = description.trim();
    if (!trimmed) {
      setIntakeError("Describe your workload first, or fill it in manually.");
      return;
    }

    setIntakeLoading(true);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: trimmed }),
      });
      const payload = (await response.json()) as IntakeApiResponse;

      if (!payload.ok) {
        setIntakeError(payload.message);
        if (lines.length === 0) {
          setLines([createEmptyLine()]);
        }
        return;
      }

      const nextLines: WorkloadLine[] = [];
      const nextInferred: Record<string, Partial<InferredFlags>> = {};
      for (const extracted of payload.data.lines) {
        const id = makeId();
        nextLines.push({
          id,
          label: extracted.label,
          provider: extracted.provider,
          modelId: extracted.modelId,
          requestsPerMonth: extracted.requestsPerMonth,
          avgInputTokens: extracted.avgInputTokens,
          avgOutputTokens: extracted.avgOutputTokens,
          taskType: extracted.taskType,
          qualityRequirement: extracted.qualityRequirement,
          repeatedPrefixShare: extracted.repeatedPrefixShare,
          batchableShare: extracted.batchableShare,
        });
        nextInferred[id] = extracted.inferred;
      }

      setLines(nextLines);
      setInferredByLineId(nextInferred);
      setIntakeMeta({
        confidence: payload.data.confidence,
        notes: payload.data.notes,
      });
      setValidationErrors({});
    } catch {
      setIntakeError(
        "Could not reach the AI intake endpoint. Please fill in your workload manually below.",
      );
      if (lines.length === 0) {
        setLines([createEmptyLine()]);
      }
    } finally {
      setIntakeLoading(false);
    }
  }

  function handleStartManual() {
    setIntakeError(null);
    setFormError(null);
    if (lines.length === 0) {
      setLines([createEmptyLine()]);
    }
  }

  function handleLineChange(
    updated: WorkloadLine,
    clearedField: keyof InferredFlags | "label",
  ) {
    setLines((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    setResult(null); // Require explicit re-confirm after edits
    if (clearedField !== "label") {
      setInferredByLineId((prev) => {
        const current = prev[updated.id];
        if (!current) return prev;
        return {
          ...prev,
          [updated.id]: {
            ...current,
            [clearedField]: false,
            ...(clearedField === "provider" ? { modelId: false } : {}),
          },
        };
      });
    }
  }

  function handleAddLine() {
    setLines((prev) => [...prev, createEmptyLine()]);
    setResult(null);
  }

  function handleRemoveLine(id: string) {
    setLines((prev) => prev.filter((l) => l.id !== id));
    setInferredByLineId((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setValidationErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setResult(null);
  }

  function handleReset() {
    clearWorkloadState();
    setDescription("");
    setLines([]);
    setInferredByLineId({});
    setIntakeMeta(null);
    setIntakeError(null);
    setFormError(null);
    setValidationErrors({});
    setResult(null);
  }

  function handleCalculate() {
    setFormError(null);
    setValidationErrors({});

    const parsed = workloadListSchema.safeParse(lines);
    if (!parsed.success) {
      const fieldErrors: Record<string, Record<string, string>> = {};
      for (const issue of parsed.error.issues) {
        const lineIndex = typeof issue.path[0] === "number" ? issue.path[0] : -1;
        const field = typeof issue.path[1] === "string" ? issue.path[1] : "_root";
        const lineId = lines[lineIndex]?.id ?? "_form";
        fieldErrors[lineId] = {
          ...(fieldErrors[lineId] ?? {}),
          [field]: issue.message,
        };
      }
      setValidationErrors(fieldErrors);
      setFormError("Please fix the highlighted workload fields before calculating.");
      setResult(null);
      return;
    }

    const computed = optimizeWorkload(parsed.data);
    setResult(computed);
  }

  return (
    <div className="space-y-8">
      {/* Plain-English intake section */}
      <section
        aria-labelledby="intake-heading"
        className="rounded-lg border border-neutral-200 bg-white p-6 shadow-xs"
      >
        <h2
          id="intake-heading"
          className="text-lg font-semibold text-neutral-900"
        >
          1. Describe your LLM workload
        </h2>
        <p className="mt-1 text-sm text-neutral-600">
          Paste a rough description of your models, volumes, and tasks. We will
          pre-fill the editable form so you can confirm every number before
          calculating.
        </p>

        <form onSubmit={handleIntakeSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="workload-description"
              className="block text-sm font-medium text-neutral-800"
            >
              Describe your workload
            </label>
            <textarea
              id="workload-description"
              rows={4}
              maxLength={MAX_INTAKE_CHARS}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. We run about 250k support chats a month on GPT-4-class with ~2k input tokens and a repeated system prompt, plus 80k nightly invoice extractions that can wait 24 hours."
              className="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 shadow-xs focus:border-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/20"
            />
            <p className="mt-1 text-xs text-neutral-500">
              {description.length} / {MAX_INTAKE_CHARS} characters
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={intakeLoading}
              className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2 disabled:opacity-60"
            >
              {intakeLoading ? "Extracting..." : "Parse with AI"}
            </button>
            <button
              type="button"
              onClick={handleStartManual}
              className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-50 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2"
            >
              Fill it in manually
            </button>
            {lines.length > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="ml-auto text-xs font-medium text-neutral-600 underline hover:text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
              >
                Clear saved form
              </button>
            )}
          </div>
        </form>

        {intakeError && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-950"
          >
            {intakeError}
          </div>
        )}
      </section>

      {/* Editable review form */}
      {lines.length > 0 && (
        <section aria-labelledby="review-heading" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2
                id="review-heading"
                className="text-lg font-semibold text-neutral-900"
              >
                2. Review and confirm workload lines
              </h2>
              <p className="mt-0.5 text-sm text-neutral-600">
                No cost calculation runs until you click Calculate. Fields
                marked <span className="font-medium text-amber-900">Inferred</span>{" "}
                were estimated or mapped by AI intake.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddLine}
              className="rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2"
            >
              + Add workload line
            </button>
          </div>

          {intakeMeta && (
            <div className="rounded-md border border-neutral-200 bg-neutral-100 px-3.5 py-2.5 text-xs text-neutral-800">
              <span className="font-semibold">
                AI intake confidence: {Math.round(intakeMeta.confidence * 100)}%
              </span>
              {intakeMeta.notes ? ` — ${intakeMeta.notes}` : ""}
            </div>
          )}

          <div className="space-y-4">
            {lines.map((line, index) => (
              <WorkloadLineRow
                key={line.id}
                index={index}
                line={line}
                inferred={inferredByLineId[line.id] ?? {}}
                errors={validationErrors[line.id] ?? {}}
                canRemove={lines.length > 1}
                onChange={handleLineChange}
                onRemove={() => handleRemoveLine(line.id)}
              />
            ))}
          </div>

          {formError && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCalculate}
              className="rounded-md bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2"
            >
              Calculate
            </button>
          </div>
        </section>
      )}

      {/* Temporary Day 2 calculation preview */}
      {result && <CalculationPreview result={result} />}
    </div>
  );
}
