// Practice mode: replay a past 2026 regular-season day with the same points as
// the daily game. Practice is kept apart from the real game on purpose:
// - its game data lives in its own table (practice_days), never in slates/days;
// - cards are scored on request and never saved, so nothing reaches picks,
//   results, the daily or all-time leaderboards, or anyone's streak;
// - there is no early-pick bonus or streak multiplier in practice.
import { existsSync } from "node:fs";
import path from "node:path";
import { HIT_SLOTS, SLOTS, type Slot } from "./config";
import { gameDay } from "./clock";
import { q } from "./db";
import { buildSlate, dayIsOver } from "./game";
import { getBoxscoreLines } from "./mlb";
import { PRACTICE_DAYS } from "./practiceDays";
import { buildDayStats, scoreCard, type PickInput } from "./scoring";
import type { BatLine, CardScore, Slate } from "./types";

export class PracticeError extends Error {}

export interface PracticeDay { date: string; games: number }

/** Past 2026 regular-season days open for practice, oldest first. */
export function practiceDays(today: string = gameDay()): PracticeDay[] {
  const fx = process.env.MLB_FIXTURES_DIR;
  return PRACTICE_DAYS.filter(([d]) => d < today)
    .filter(([d]) => !fx || existsSync(path.join(fx, d, "schedule.json"))) // local testing: only days with saved data
    .map(([date, games]) => ({ date, games }));
}

export function isPracticeDay(date: string, today: string = gameDay()): boolean {
  return practiceDays(today).some((d) => d.date === date);
}

export function randomPracticeDay(today: string = gameDay(), rand: () => number = Math.random): string | null {
  // Skip the thin days (an opener or a day after the All-Star Game) so a random pick is a full slate.
  const days = practiceDays(today);
  const full = days.filter((d) => d.games >= 8);
  const pool = full.length ? full : days;
  return pool.length ? pool[Math.floor(rand() * pool.length)].date : null;
}

interface Loaded { slate: Slate; lines: BatLine[] }

const parse = <T,>(v: T | string): T => (typeof v === "string" ? JSON.parse(v) : v);

/** A practice day's games, hitters and box scores. Read from MLB once, then kept. */
async function loadPracticeDay(date: string): Promise<Loaded> {
  if (!isPracticeDay(date)) throw new PracticeError("That day isn't open for practice.");
  const rows = await q<{ slate: Slate | string; lines: BatLine[] | string }>("select slate, lines from practice_days where date = $1", [date]);
  if (rows[0]) return { slate: parse(rows[0].slate), lines: parse(rows[0].lines) };

  const slate = await buildSlate(date);
  if (!slate.games.length || !slate.hitters.length) throw new PracticeError("We couldn't load that day's games from MLB. Try another day.");
  if (!dayIsOver(slate)) throw new PracticeError("That day's games aren't all final yet.");
  const live = slate.games.filter((g) => g.state !== "postponed");
  const lines = (await Promise.all(live.map((g) => getBoxscoreLines(g.gamePk, date)))).flat();
  if (!lines.length) throw new PracticeError("We couldn't load that day's box scores from MLB. Try another day.");
  await q(
    "insert into practice_days (date, slate, lines, loaded_at) values ($1, $2, $3, $4) on conflict (date) do nothing",
    [date, JSON.stringify(slate), JSON.stringify(lines), new Date().toISOString()],
  );
  return { slate, lines };
}

/** The day's games and pickable hitters, without any results. */
export async function getPracticeSlate(date: string): Promise<Slate> {
  return (await loadPracticeDay(date)).slate;
}

export interface PracticeResult {
  date: string;
  score: CardScore;
  lines: BatLine[]; // every batting line that day, shown after the reveal
}

/** Score a practice card. Nothing is saved. */
export async function scorePractice(date: string, picks: Partial<Record<Slot, number>>): Promise<PracticeResult> {
  const { slate, lines } = await loadPracticeDay(date);
  const byId = new Map(slate.hitters.map((h) => [h.id, h]));
  const input: Partial<Record<Slot, PickInput>> = {};
  const used = new Set<number>();
  for (const [key, val] of Object.entries(picks ?? {})) {
    const slot = key as Slot;
    if (!SLOTS.includes(slot)) throw new PracticeError(`Unknown slot ${key}.`);
    if (val == null) continue;
    const h = byId.get(Number(val));
    if (!h) throw new PracticeError("That player wasn't on that day's slate.");
    if (used.has(h.id)) throw new PracticeError("You can use each player only once.");
    used.add(h.id);
    input[slot] = { playerId: h.id, teamId: h.teamId, early: false };
  }
  if (!HIT_SLOTS.some((s) => input[s])) throw new PracticeError("Pick at least one hitter for 1B, 2B, 3B or HR.");

  const playing = new Set(slate.games.filter((g) => g.state !== "postponed").flatMap((g) => [g.away.id, g.home.id]));
  const postponed = slate.games.filter((g) => g.state === "postponed").flatMap((g) => [g.away.id, g.home.id]).filter((t) => !playing.has(t));
  const day = buildDayStats(lines, postponed);
  return { date, score: scoreCard(input, day, 0), lines: [...day.lines.values()] };
}
