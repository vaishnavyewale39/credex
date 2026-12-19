/**
 * Simple in-memory daily LLM intake call counter to keep daily spend well under $5.
 *
 * NOTE: Resets on process restart / serverless cold start and is not shared across
 * instances. Documented in ARCHITECTURE.md — replace with persistent counter later.
 */

let currentDay = "";
let count = 0;

function utcDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function consumeDailyCap(
  dailyCap: number,
  nowMs: number = Date.now(),
): { allowed: boolean; count: number; cap: number } {
  const day = utcDayKey(nowMs);
  if (day !== currentDay) {
    currentDay = day;
    count = 0;
  }

  if (dailyCap <= 0 || count >= dailyCap) {
    return { allowed: false, count, cap: dailyCap };
  }

  count += 1;
  return { allowed: true, count, cap: dailyCap };
}

export function resetDailyCapForTests(): void {
  currentDay = "";
  count = 0;
}
