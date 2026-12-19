import {
  GEMINI_RESPONSE_SCHEMA,
  INTAKE_SYSTEM_PROMPT,
  buildIntakeUserPrompt,
} from "@/lib/intake/prompt";

export type GeminiCallResult =
  | { ok: true; rawText: string }
  | { ok: false; kind: "TIMEOUT" | "UPSTREAM_ERROR"; message: string };

export async function callGeminiForIntake(params: {
  description: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
}): Promise<GeminiCallResult> {
  const { description, apiKey, model, timeoutMs } = params;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: INTAKE_SYSTEM_PROMPT }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: buildIntakeUserPrompt(description) }],
          },
        ],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
          responseSchema: GEMINI_RESPONSE_SCHEMA,
        },
      }),
    });

    if (!response.ok) {
      return {
        ok: false,
        kind: "UPSTREAM_ERROR",
        message: `AI intake upstream error (HTTP ${response.status}). Please fill in the manual form.`,
      };
    }

    const json = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return {
        ok: false,
        kind: "UPSTREAM_ERROR",
        message: "AI intake returned an empty response. Please use the manual form.",
      };
    }

    return { ok: true, rawText };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return {
        ok: false,
        kind: "TIMEOUT",
        message:
          "AI intake timed out after 10 seconds. Please fill in the manual form.",
      };
    }
    return {
      ok: false,
      kind: "UPSTREAM_ERROR",
      message:
        "Could not reach the AI intake service. Please fill in the manual form.",
    };
  } finally {
    clearTimeout(timer);
  }
}
