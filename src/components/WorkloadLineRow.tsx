"use client";

import {
  PROVIDER_LIST,
  getModelsByProvider,
  type ProviderId,
} from "@/lib/data/models";
import {
  QUALITY_REQ_LABELS,
  TASK_TYPE_LABELS,
  type QualityRequirement,
  type TaskType,
} from "@/lib/data/tiers";
import type { InferredFlags } from "@/lib/schemas/intake";
import type { WorkloadLine } from "@/lib/schemas/workload";
import { InferredBadge } from "@/components/InferredBadge";

interface WorkloadLineRowProps {
  index: number;
  line: WorkloadLine;
  inferred: Partial<InferredFlags>;
  errors: Record<string, string>;
  canRemove: boolean;
  onChange: (updated: WorkloadLine, clearedField: keyof InferredFlags | "label") => void;
  onRemove: () => void;
}

function toNonNegativeNumber(raw: string): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

export function WorkloadLineRow({
  index,
  line,
  inferred,
  errors,
  canRemove,
  onChange,
  onRemove,
}: WorkloadLineRowProps) {
  const providerModels = getModelsByProvider(line.provider);
  const idPrefix = `line-${line.id}`;

  const inputClass =
    "mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 shadow-xs focus:border-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/20";

  function handleProviderChange(nextProvider: ProviderId) {
    const models = getModelsByProvider(nextProvider);
    const firstModel = models[0];
    onChange(
      {
        ...line,
        provider: nextProvider,
        modelId: firstModel ? firstModel.id : line.modelId,
      },
      "provider",
    );
  }

  return (
    <fieldset className="rounded-lg border border-neutral-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-3">
        <legend className="text-sm font-semibold text-neutral-900">
          Workload line {index + 1}
        </legend>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="rounded px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-600"
          >
            Remove line
          </button>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Label */}
        <div className="sm:col-span-2 lg:col-span-3">
          <label
            htmlFor={`${idPrefix}-label`}
            className="block text-xs font-medium text-neutral-700"
          >
            Workload name (optional)
          </label>
          <input
            id={`${idPrefix}-label`}
            type="text"
            value={line.label ?? ""}
            onChange={(e) =>
              onChange({ ...line, label: e.target.value }, "label")
            }
            placeholder="e.g. Customer support chatbot"
            className={inputClass}
          />
        </div>

        {/* Provider */}
        <div>
          <div className="flex items-center gap-2">
            <label
              htmlFor={`${idPrefix}-provider`}
              className="text-xs font-medium text-neutral-700"
            >
              Provider
            </label>
            {inferred.provider && <InferredBadge fieldLabel="Provider" />}
          </div>
          <select
            id={`${idPrefix}-provider`}
            value={line.provider}
            onChange={(e) => handleProviderChange(e.target.value as ProviderId)}
            className={inputClass}
          >
            {PROVIDER_LIST.map((p) => (
              <option key={p.id} value={p.id}>
                {p.displayName}
              </option>
            ))}
          </select>
          {errors.provider && (
            <p className="mt-1 text-xs text-red-700">{errors.provider}</p>
          )}
        </div>

        {/* Model */}
        <div>
          <div className="flex items-center gap-2">
            <label
              htmlFor={`${idPrefix}-model`}
              className="text-xs font-medium text-neutral-700"
            >
              Model
            </label>
            {inferred.modelId && <InferredBadge fieldLabel="Model" />}
          </div>
          <select
            id={`${idPrefix}-model`}
            value={line.modelId}
            onChange={(e) =>
              onChange({ ...line, modelId: e.target.value }, "modelId")
            }
            className={inputClass}
          >
            {providerModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName} (${m.inputPer1M} / ${m.outputPer1M} per 1M)
              </option>
            ))}
          </select>
          {errors.modelId && (
            <p className="mt-1 text-xs text-red-700">{errors.modelId}</p>
          )}
        </div>

        {/* Requests per month */}
        <div>
          <div className="flex items-center gap-2">
            <label
              htmlFor={`${idPrefix}-requests`}
              className="text-xs font-medium text-neutral-700"
            >
              Requests / month
            </label>
            {inferred.requestsPerMonth && (
              <InferredBadge fieldLabel="Requests per month" />
            )}
          </div>
          <input
            id={`${idPrefix}-requests`}
            type="number"
            min={0}
            step={1}
            value={line.requestsPerMonth}
            onChange={(e) =>
              onChange(
                { ...line, requestsPerMonth: toNonNegativeNumber(e.target.value) },
                "requestsPerMonth",
              )
            }
            className={inputClass}
          />
          {errors.requestsPerMonth && (
            <p className="mt-1 text-xs text-red-700">{errors.requestsPerMonth}</p>
          )}
        </div>

        {/* Avg input tokens */}
        <div>
          <div className="flex items-center gap-2">
            <label
              htmlFor={`${idPrefix}-input-tokens`}
              className="text-xs font-medium text-neutral-700"
            >
              Avg input tokens / req
            </label>
            {inferred.avgInputTokens && (
              <InferredBadge fieldLabel="Average input tokens" />
            )}
          </div>
          <input
            id={`${idPrefix}-input-tokens`}
            type="number"
            min={0}
            step={1}
            value={line.avgInputTokens}
            onChange={(e) =>
              onChange(
                { ...line, avgInputTokens: toNonNegativeNumber(e.target.value) },
                "avgInputTokens",
              )
            }
            className={inputClass}
          />
          {errors.avgInputTokens && (
            <p className="mt-1 text-xs text-red-700">{errors.avgInputTokens}</p>
          )}
        </div>

        {/* Avg output tokens */}
        <div>
          <div className="flex items-center gap-2">
            <label
              htmlFor={`${idPrefix}-output-tokens`}
              className="text-xs font-medium text-neutral-700"
            >
              Avg output tokens / req
            </label>
            {inferred.avgOutputTokens && (
              <InferredBadge fieldLabel="Average output tokens" />
            )}
          </div>
          <input
            id={`${idPrefix}-output-tokens`}
            type="number"
            min={0}
            step={1}
            value={line.avgOutputTokens}
            onChange={(e) =>
              onChange(
                { ...line, avgOutputTokens: toNonNegativeNumber(e.target.value) },
                "avgOutputTokens",
              )
            }
            className={inputClass}
          />
          {errors.avgOutputTokens && (
            <p className="mt-1 text-xs text-red-700">{errors.avgOutputTokens}</p>
          )}
        </div>

        {/* Task type */}
        <div>
          <div className="flex items-center gap-2">
            <label
              htmlFor={`${idPrefix}-task`}
              className="text-xs font-medium text-neutral-700"
            >
              Task type
            </label>
            {inferred.taskType && <InferredBadge fieldLabel="Task type" />}
          </div>
          <select
            id={`${idPrefix}-task`}
            value={line.taskType}
            onChange={(e) =>
              onChange(
                { ...line, taskType: e.target.value as TaskType },
                "taskType",
              )
            }
            className={inputClass}
          >
            {(Object.entries(TASK_TYPE_LABELS) as Array<[TaskType, string]>).map(
              ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ),
            )}
          </select>
          {errors.taskType && (
            <p className="mt-1 text-xs text-red-700">{errors.taskType}</p>
          )}
        </div>

        {/* Quality requirement */}
        <div>
          <div className="flex items-center gap-2">
            <label
              htmlFor={`${idPrefix}-quality`}
              className="text-xs font-medium text-neutral-700"
            >
              Quality requirement
            </label>
            {inferred.qualityRequirement && (
              <InferredBadge fieldLabel="Quality requirement" />
            )}
          </div>
          <select
            id={`${idPrefix}-quality`}
            value={line.qualityRequirement}
            onChange={(e) =>
              onChange(
                {
                  ...line,
                  qualityRequirement: e.target.value as QualityRequirement,
                },
                "qualityRequirement",
              )
            }
            className={inputClass}
          >
            {(
              Object.entries(QUALITY_REQ_LABELS) as Array<
                [QualityRequirement, string]
              >
            ).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          {errors.qualityRequirement && (
            <p className="mt-1 text-xs text-red-700">
              {errors.qualityRequirement}
            </p>
          )}
        </div>

        {/* Repeated prefix share */}
        <div>
          <div className="flex items-center gap-2">
            <label
              htmlFor={`${idPrefix}-prefix`}
              className="text-xs font-medium text-neutral-700"
            >
              Repeated prefix share (0–1)
            </label>
            {inferred.repeatedPrefixShare && (
              <InferredBadge fieldLabel="Repeated prefix share" />
            )}
          </div>
          <input
            id={`${idPrefix}-prefix`}
            type="number"
            min={0}
            max={1}
            step={0.05}
            value={line.repeatedPrefixShare}
            onChange={(e) =>
              onChange(
                {
                  ...line,
                  repeatedPrefixShare: toNonNegativeNumber(e.target.value),
                },
                "repeatedPrefixShare",
              )
            }
            className={inputClass}
          />
          {errors.repeatedPrefixShare && (
            <p className="mt-1 text-xs text-red-700">
              {errors.repeatedPrefixShare}
            </p>
          )}
        </div>

        {/* Batchable share */}
        <div>
          <div className="flex items-center gap-2">
            <label
              htmlFor={`${idPrefix}-batch`}
              className="text-xs font-medium text-neutral-700"
            >
              Batchable share (0–1)
            </label>
            {inferred.batchableShare && (
              <InferredBadge fieldLabel="Batchable share" />
            )}
          </div>
          <input
            id={`${idPrefix}-batch`}
            type="number"
            min={0}
            max={1}
            step={0.05}
            value={line.batchableShare}
            onChange={(e) =>
              onChange(
                { ...line, batchableShare: toNonNegativeNumber(e.target.value) },
                "batchableShare",
              )
            }
            className={inputClass}
          />
          {errors.batchableShare && (
            <p className="mt-1 text-xs text-red-700">{errors.batchableShare}</p>
          )}
        </div>
      </div>
    </fieldset>
  );
}
