// End to end: a full game day from picks to leaderboard, using saved MLB data
// for Sat Aug 15, 2026 and a pretend clock.
import { beforeAll, describe, expect, it } from "vitest";
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const fx = mkdtempSync(path.join(os.tmpdir(), "mlbfx-"));
cpSync(path.join(__dirname, "../fixtures/2026-08-15"), path.join(fx, "2026-08-15"), { recursive: true });
// A second, made-up day: the same games one day later, to test streaks.
mkdirSync(path.join(fx, "2026-08-16"));
for (const f of readdirSync(path.join(fx, "2026-08-15"))) {
  let s = readFileSync(path.join(fx, "2026-08-15", f), "utf8");
  if (f === "schedule.json") s = s.replaceAll("2026-08-16T", "2026-08-17T").replaceAll("2026-08-15", "2026-08-16");
  writeFileSync(path.join(fx, "2026-08-16", f), s);
}
process.env.MLB_FIXTURES_DIR = fx;
delete process.env.DATABASE_URL;
delete process.env.PGLITE_DIR;

const at = (iso: string) => { process.env.SIM_NOW = iso; };

let game: typeof import("@/lib/game");
let auth: typeof import("@/lib/auth");
const ids: Record<string, number> = {};

beforeAll(async () => {
  game = await import("@/lib/game");
  auth = await import("@/lib/auth");
  for (const n of ["Alice", "Bob", "Carol"]) ids[n] = (await auth.createUser(n, "password123")).id;
});

const D1 = "2026-08-15", D2 = "2026-08-16";
const PERFECT = { "1B": 805300, "2B": 664761, "3B": 682998, HR: 695491, BB: 681082 } as const; // Marsee, Bohm, Carroll, J. Baez, Stott

describe("a full game day", () => {
  it("loads the day's games and hitters, leaving out pitchers", async () => {
    at("2026-08-15T14:00:00Z");
    const s = await game.getSlate(D1);
    expect(s.games).toHaveLength(15);
    expect(s.hitters).toHaveLength(298);
    expect(s.hitters.some((h) => h.name.includes("Starting Pitcher"))).toBe(false);
    expect(s.firstPitch).toBe("2026-08-15T17:10:00Z");
  });

  it("accounts: rejects a taken name and a wrong password", async () => {
    await expect(auth.createUser("alice", "whatever123")).rejects.toThrow("taken");
    expect(await auth.verifyLogin("ALICE", "password123")).toMatchObject({ display: "Alice" });
    expect(await auth.verifyLogin("Alice", "nope")).toBeNull();
  });

  it("saves picks before first pitch", async () => {
    at("2026-08-15T14:00:00Z");
    const card = await game.savePicks(ids.Alice, D1, { ...PERFECT });
    expect(Object.keys(card.slots)).toHaveLength(5);
    await game.savePicks(ids.Bob, D1, { "1B": 671976 }); // Tristan Peters, CWS @ DET 1:10 PM ET
    await game.savePicks(ids.Carol, D1, { "1B": 805300 });
  });

  it("locks a pick once its game starts, and blocks players whose game started", async () => {
    at("2026-08-15T18:00:00Z");
    await expect(game.savePicks(ids.Bob, D1, { "1B": 664761 })).rejects.toThrow(/locked/);
    await expect(game.savePicks(ids.Bob, D1, { "3B": 545341 })).rejects.toThrow(/already started/); // Grichuk, CWS
    await expect(game.savePicks(ids.Bob, D1, { "2B": 664761, "3B": 664761 })).rejects.toThrow(/only once/);
    const card = await game.savePicks(ids.Bob, D1, { "2B": 664761, "3B": 545361, HR: 660271 }); // Bohm, Trout, Ohtani
    expect(card.slots["1B"]?.locked).toBe(true);
    expect(card.slots["HR"]?.locked).toBe(false);
  });

  it("won't score until every game is over", async () => {
    at("2026-08-15T23:00:00Z");
    expect(await game.scoreDay(D1)).toEqual({ notReady: true });
  });

  it("only takes picks for today", async () => {
    at("2026-08-16T08:00:00Z");
    await expect(game.savePicks(ids.Bob, D1, { BB: 681082 })).rejects.toThrow(/today/);
  });

  it("scores the day after the last game", async () => {
    at("2026-08-16T08:00:00Z");
    expect(await game.scorePending()).toEqual([D1]);
    const a = (await game.getCard(ids.Alice, D1)).result!;
    expect(a.slots.map((s) => s.pts)).toEqual([100, 100, 100, 100, 50]);
    expect(a).toMatchObject({ base: 450, early: 50, perfect: true, streak: 1, multiplier: 1, total: 700 });
    const b = (await game.getCard(ids.Bob, D1)).result!;
    expect(b.slots.map((s) => [s.slot, s.pts, s.early])).toEqual([["1B", 100, true], ["2B", 100, false], ["3B", 40, false], ["HR", 40, false]]);
    expect(b.total).toBe(290);
    const c = (await game.getCard(ids.Carol, D1)).result!;
    expect(c).toMatchObject({ fullCard: false, streak: 0, total: 110 });
    const board = await game.dailyLeaderboard(D1);
    expect(board.map((r) => [r.rank, r.display, r.total])).toEqual([[1, "Alice", 700], [2, "Bob", 290], [3, "Carol", 110]]);
    expect(await game.scorePending()).toEqual([]); // nothing left to do
  });

  it("builds a streak over consecutive days", async () => {
    at("2026-08-16T15:00:00Z");
    await game.savePicks(ids.Alice, D2, { ...PERFECT });
    await game.savePicks(ids.Carol, D2, { "1B": 805300, "2B": 664761, "3B": 682998, HR: 660271 });
    at("2026-08-17T09:00:00Z");
    expect(await game.scorePending()).toEqual([D2]);
    const a = (await game.getCard(ids.Alice, D2)).result!;
    expect(a).toMatchObject({ streak: 2, multiplier: 1.1, subtotal: 700, total: 770 });
    const c = (await game.getCard(ids.Carol, D2)).result!;
    expect(c).toMatchObject({ streak: 1, multiplier: 1 });
    const all = await game.allTimeLeaderboard();
    expect(all[0]).toMatchObject({ rank: 1, display: "Alice", total: 1470, days: 2, perfects: 2, streak: 2 });
    expect(all.find((r) => r.display === "Bob")).toMatchObject({ days: 1, streak: 0 });
  });
});
