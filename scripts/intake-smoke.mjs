import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesPath = path.join(__dirname, "..", "tests", "fixtures", "intake-inputs.json");
const baseUrl = (process.env.SMOKE_BASE_URL || "http://localhost:3000").replace(/\/$/, "");

/**
 * Manual live smoke script for POST /api/intake.
 * Reads tricky fixtures and prints pass/fail per input WITHOUT printing any API key.
 *
 * Usage:
 *   1. Put GEMINI_API_KEY, INTAKE_ENABLED=true, and GEMINI_MODEL in credex/.env.local
 *   2. Start `npm run dev` in one terminal
 *   3. Run `npm run intake:smoke` in another terminal
 */
async function main() {
  const raw = JSON.parse(readFileSync(fixturesPath, "utf8"));
  const fixtures = raw.map((f) => ({
    ...f,
    description: f.description === "REPEAT_1600" ? "a".repeat(1600) : f.description,
  }));

  console.log(`Running ${fixtures.length} intake smoke checks against ${baseUrl}/api/intake\n`);

  let passed = 0;
  let failed = 0;

  for (const fx of fixtures) {
    try {
      const res = await fetch(`${baseUrl}/api/intake`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: fx.description }),
      });

      const body = await res.json();
      const ok =
        fx.expected === "reject_400"
          ? res.status === 400 && body.ok === false
          : res.status === 200 && body.ok === true;

      if (ok) {
        passed += 1;
        const summary =
          body.ok === true
            ? `lines=${body.data.lines.length} conf=${body.data.confidence}`
            : `code=${body.code}`;
        console.log(`PASS  [${fx.id}] HTTP ${res.status} (${summary})`);
      } else {
        failed += 1;
        const detail =
          body.ok === false ? `code=${body.code} msg="${body.message}"` : "unexpected 200";
        console.log(`FAIL  [${fx.id}] HTTP ${res.status} expected=${fx.expected} ${detail}`);
      }
    } catch (err) {
      failed += 1;
      console.log(`FAIL  [${fx.id}] network error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed (no secrets logged).`);
  process.exit(failed > 0 ? 1 : 0);
}

main();
