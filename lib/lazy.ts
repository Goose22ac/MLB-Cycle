import { scorePending } from "./game";

// Score finished days when people visit, at most every few minutes per server,
// so results appear soon after the last out even between daily cron runs.
const g = globalThis as unknown as { __lastScoreTry?: number };
export async function scoreIfDue(): Promise<void> {
  const t = Date.now();
  if (g.__lastScoreTry && t - g.__lastScoreTry < 5 * 60_000) return;
  g.__lastScoreTry = t;
  try {
    await scorePending();
  } catch (e) {
    console.error("scoring failed", e);
  }
}
