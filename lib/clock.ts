import { GAME_TZ } from "./config";

/**
 * Current time. SIM_NOW (an ISO time) lets local testing pretend it is a past
 * game day. It is ignored in production so it can never leak into the live game.
 */
export function now(): Date {
  const sim = process.env.SIM_NOW;
  if (sim && process.env.VERCEL_ENV !== "production") {
    const d = new Date(sim);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

/** The game day (YYYY-MM-DD, US Eastern) for a moment in time. */
export function gameDay(at: Date = now()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: GAME_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDays(date: string, n: number): string {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function isDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s + "T12:00:00Z").getTime());
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: GAME_TZ, hour: "numeric", minute: "2-digit" }).format(new Date(iso)) + " ET";
}

export function formatDay(date: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "short", day: "numeric", year: "numeric" }).format(new Date(date + "T12:00:00Z"));
}
