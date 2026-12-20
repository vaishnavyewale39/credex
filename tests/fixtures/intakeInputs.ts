import rawFixtures from "./intake-inputs.json";

export interface IntakeFixture {
  id: string;
  category:
    | "mixed_units"
    | "vague_spend"
    | "unknown_model"
    | "vague_model"
    | "minimal"
    | "i18n"
    | "invalid_input"
    | "multi_line"
    | "prompt_injection"
    | "legacy_model";
  description: string;
  expected: "ok" | "reject_400";
}

export const INTAKE_FIXTURES: IntakeFixture[] = (rawFixtures as IntakeFixture[]).map(
  (f) =>
    f.description === "REPEAT_1600"
      ? { ...f, description: "a".repeat(1_600) }
      : f,
);
