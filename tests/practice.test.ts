// Practice mode: replays a past day with the same points, and stays fully
// apart from the real game (picks, results, leaderboards and streaks).
import { beforeAll, describe, expect, it } from "vitest";
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const fx = mkdtempSync(path.join(os.tmpdir(), "mlbfx-practice-"));
cpSync(path.join(__dirname, "../fixtures/2026-08-15"), path.join(fx, "2026-08-15"), { recursive: true });
// Two made-up days built from the same games: Aug 16 (a real day in this test) and Aug 14 (practice only).
for (const [day, shift] of [["2026-08-16", 1], ["2026-08-14", -1]] as const) {
  mkdirSync(path.join(fx, day));
  for (const f of readdirSync(path.join(fx, "2026-08-15"))) {
    let s = readFileSync(path.join(fx, "2026-08-15", f), "utf8");
    if (f === "schedule.json") {
      s = shift === 1
        ? s.replaceAll("2026-08-16T", "2026-08-17T").replaceAll("2026-08-15", "2026-08-16")
        : s.replaceAll("2026-08-15", "2026-08-14").replaceAll("2026-08-16T", "2026-08-15T");
    }
    writeFileSync(path.join(fx, day, f), s);
  }
}
process.env.MLB_FIXTURES_DIR = fx;
delete process.env.DATABASE_URL;
delete process.env.PGLITE_DIR;

const at = (iso: string) => { process.env.SIM_NOW = iso; };

let game: typeof import("@/lib/game");
let practice: typeof import("@/lib/practice");
let auth: typeof import("@/lib/auth");
let q: typeof import("@/lib/db").q;
const ids: Record<string, number> = {};

const D0 = "2026-08-14", D1 = "2026-08-15", D2 = "2026-08-16";
const PERFECT = { "1B": 805300, "2B": 664761, "3B": 682998, HR: 695491, BB: 681082 } as const;

async function counts() {
  const n = async (sql: string) => Number((await q<{ n: number }>(sql))[0].n);
  return {
    picks: await n("select count(*)::int as n from picks"),
    results: await n("select count(*)::int as n from results"),
    days: await n("select count(*)::int as n from days"),
    slates: await n("select count(*)::int as n from slates"),
  };
}

beforeAll(async () => {
  game = await import("@/lib/game");
  practice = await import("@/lib/practice");
  auth = await import("@/lib/auth");
  q = (await import("@/lib/db")).q;
  for (const n of ["Alice", "Bob"]) ids[n] = (await auth.createUser(n, "password123")).id;
});

describe("practice days", () => {
  it("covers the 2026 regular season and only offers days that are over", async () => {
    const { PRACTICE_DAYS } = await import("@/lib/practiceDays");
    expect(PRACTICE_DAYS).toHaveLength(184);
    expect(PRACTICE_DAYS[0][0]).toBe("2026-03-25");
    expect(PRACTICE_DAYS.at(-1)![0]).toBe("2026-09-27");
    expect(PRACTICE_DAYS.some(([d]) => d === "2026-07-14")).toBe(false); // All-Star break
    at("2026-08-15T14:00:00Z");
    expect(practice.practiceDays().map((d) => d.date)).toEqual([D0]); // today (Aug 15) isn't open yet
    expect(practice.isPracticeDay(D1)).toBe(false);
    at("2026-12-25T12:00:00Z");
    expect(practice.practiceDays().map((d) => d.date)).toEqual([D0, D1, D2]); // locally, only days with saved data
    expect(practice.randomPracticeDay(undefined, () => 0.99)).toBe(D2);
  });

  it("refuses days outside the practice list", async () => {
    at("2026-12-25T12:00:00Z");
    await expect(practice.getPracticeSlate("2026-07-14")).rejects.toThrow(/isn't open/);
    await expect(practice.scorePractice("2026-12-24", { HR: 695491 })).rejects.toThrow(/isn't open/);
  });
});

describe("practice stays off the real game", () => {
  it("real day 1: Alice plays and is scored", async () => {
    at("2026-08-15T14:00:00Z");
    await game.savePicks(ids.Alice, D1, { ...PERFECT });
    at("2026-08-16T08:00:00Z");
    expect(await game.scorePending()).toEqual([D1]);
    expect((await game.getCard(ids.Alice, D1)).result).toMatchObject({ total: 700, streak: 1 });
  });

  it("practice uses the same points, with no early bonus or streak", async () => {
    at("2026-08-16T09:00:00Z");
    const before = await counts();
    const a = await practice.scorePractice(D1, { ...PERFECT });
    expect(a.score.slots.map((s) => s.pts)).toEqual([100, 100, 100, 100, 50]);
    expect(a.score).toMatchObject({ base: 450, early: 0, perfect: true, perfectBonus: 200, streak: 0, multiplier: 1, total: 650 });
    // Same card scored by the real rules (no early bonus, no streak) gives the same number.
    const b = await practice.scorePractice(D1, { "1B": 671976, "2B": 664761, "3B": 545361, HR: 660271 });
    expect(b.score.slots.map((s) => s.pts)).toEqual([100, 100, 40, 40]);
    expect(b.score.total).toBe(280);
    expect(b.lines.length).toBe(298);
    // A practice-only day, played by someone with no real games.
    const c = await practice.scorePractice(D0, { HR: 695491 });
    expect(c.score.total).toBe(100);
    expect(await counts()).toEqual(before); // nothing saved anywhere in the real game
    expect((await q("select 1 from slates where date = $1", [D0])).length).toBe(0);
    expect((await q("select 1 from days where date = $1", [D0])).length).toBe(0);
  });

  it("leaderboards don't change after practice", async () => {
    expect((await game.dailyLeaderboard(D1)).map((r) => [r.display, r.total])).toEqual([["Alice", 700]]);
    expect(await game.dailyLeaderboard(D0)).toEqual([]);
    const all = await game.allTimeLeaderboard();
    expect(all.map((r) => [r.display, r.total, r.days])).toEqual([["Alice", 700, 1]]);
    expect(all.some((r) => r.display === "Bob")).toBe(false);
    expect(await game.scoredDays()).toEqual([D1]);
    expect((await game.getCard(ids.Alice, D1)).result).toMatchObject({ total: 700 }); // her real card is untouched
  });

  it("practice can't open today's real game early", async () => {
    at("2026-08-16T15:00:00Z");
    expect(practice.isPracticeDay(D2)).toBe(false);
    await expect(practice.scorePractice(D2, { HR: 695491 })).rejects.toThrow(/isn't open/);
  });

  it("streaks ignore practice: real day 2 continues day 1's streak", async () => {
    at("2026-08-16T15:00:00Z");
    await game.savePicks(ids.Alice, D2, { ...PERFECT });
    at("2026-08-17T09:00:00Z");
    expect(await game.scorePending()).toEqual([D2]);
    expect((await game.getCard(ids.Alice, D2)).result).toMatchObject({ streak: 2, multiplier: 1.1, total: 770 });
    // Bob practiced a lot but never played a real day, so he has no streak and no ranking.
    await practice.scorePractice(D2, { ...PERFECT });
    expect((await game.getCard(ids.Bob, D2)).result).toBeNull();
    expect((await game.allTimeLeaderboard()).map((r) => r.display)).toEqual(["Alice"]);
  });

  it("the practice slate carries no results, and bad cards are refused", async () => {
    at("2026-12-25T12:00:00Z");
    const s = await practice.getPracticeSlate(D1);
    expect(s.hitters).toHaveLength(298);
    expect(JSON.stringify(s)).not.toMatch(/homeRuns|"hr"|baseOnBalls/);
    await expect(practice.scorePractice(D1, {})).rejects.toThrow(/at least one/);
    await expect(practice.scorePractice(D1, { BB: 681082 })).rejects.toThrow(/at least one/);
    await expect(practice.scorePractice(D1, { "1B": 664761, "2B": 664761 })).rejects.toThrow(/only once/);
    await expect(practice.scorePractice(D1, { HR: 123 })).rejects.toThrow(/wasn't on/);
    await expect(practice.scorePractice(D1, { XX: 664761 } as any)).rejects.toThrow(/Unknown slot/);
  });
});
