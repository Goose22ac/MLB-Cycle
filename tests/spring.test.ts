// SLATE_MODE=spring on real spring training data: Sun Mar 1, 2026 (split squads,
// two ties, non-roster invitees) and Wed Mar 4, 2026 (exhibitions against national
// teams). Fixtures come from scripts/make-spring-fixtures.mjs.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import path from "node:path";

const at = (iso: string) => vi.stubEnv("SIM_NOW", iso);

let game: typeof import("@/lib/game");
let mlb: typeof import("@/lib/mlb");
let auth: typeof import("@/lib/auth");
const ids: Record<string, number> = {};

beforeAll(async () => {
  vi.stubEnv("MLB_FIXTURES_DIR", path.join(__dirname, "../fixtures"));
  vi.stubEnv("SLATE_MODE", "spring");
  vi.stubEnv("DATABASE_URL", "");
  vi.stubEnv("PGLITE_DIR", "");
  game = await import("@/lib/game");
  mlb = await import("@/lib/mlb");
  auth = await import("@/lib/auth");
  for (const n of ["Alice", "Bob", "Carol"]) ids[n] = (await auth.createUser(n, "password123")).id;
});

afterAll(() => vi.unstubAllEnvs());

const D1 = "2026-03-01", D4 = "2026-03-04";
const ATL = 144;

describe("spring training slate", () => {
  it("leaves spring games out unless SLATE_MODE is spring", async () => {
    vi.stubEnv("SLATE_MODE", "");
    expect(await mlb.getSchedule(D1)).toHaveLength(0);
    vi.stubEnv("SLATE_MODE", "spring");
    const games = await mlb.getSchedule(D1);
    expect(games).toHaveLength(16);
    expect(games.filter((g) => g.tie).map((g) => g.gamePk).sort()).toEqual([831531, 831639]);
    expect(games.every((g) => g.state === "final" && g.gameType === "S")).toBe(true);
  });

  it("lets you pick non-roster invitees, leaves out pitchers, and locks split squads at the earlier game", async () => {
    at("2026-03-01T15:00:00Z");
    const s = await game.getSlate(D1);
    expect(s.games).toHaveLength(16);
    expect(s.firstPitch).toBe("2026-03-01T18:05:00Z");
    const atl = s.hitters.filter((h) => h.teamId === ATL);
    const names = atl.map((h) => h.name);
    expect(names).toContain("Brewer Hicklen"); // non-roster invitee, only in the box score's camp list
    expect(names).toContain("Ronald Acuña Jr."); // on the roster, didn't play
    expect(names).not.toContain("Chris Sale"); // pitcher
    expect(new Set(atl.map((h) => h.id)).size).toBe(atl.length); // listed once despite two games
    expect(new Set(atl.map((h) => h.gamePk))).toEqual(new Set([831585])); // first ATL game on the schedule
    expect(s.hitters.filter((h) => h.teamId === 142)).toHaveLength(18); // MIN
  });

  it("takes picks before first pitch and locks them after", async () => {
    at("2026-03-01T15:00:00Z");
    // Clase (TOR), Olson (ATL squad 2), Varsho (TOR), Riley (ATL squad 2), Hicklen (ATL squad 1)
    await game.savePicks(ids.Alice, D1, { "1B": 682729, "2B": 621566, "3B": 662139, HR: 663586, BB: 676551 });
    // Gil (ATL squad 1), Greene (DET, tie), Clase (TOR, tie), Hicklen
    await game.savePicks(ids.Bob, D1, { "1B": 808535, "2B": 682985, "3B": 682729, HR: 676551 });
    at("2026-03-01T18:30:00Z");
    await expect(game.savePicks(ids.Carol, D1, { HR: 663586 })).rejects.toThrow(/already started/);
    at("2026-03-01T17:00:00Z");
    await game.savePicks(ids.Carol, D1, { HR: 605137 }); // Josh Bell, MIN (tie)
  });

  it("scores ties and both halves of a split squad", async () => {
    at("2026-03-02T08:00:00Z");
    expect(await game.scorePending()).toEqual([D1]);
    const a = (await game.getCard(ids.Alice, D1)).result!;
    expect(a.slots.map((x) => [x.slot, x.pts, x.why])).toEqual([
      ["1B", 100, "Exact"], // Clase: 3 hits, 2 singles
      ["2B", 25, "Teammate did it"], // Olson 0-for-3; Workinger doubled for the other ATL squad
      ["3B", 40, "Different hit"], // Varsho doubled
      ["HR", 100, "Exact"], // Riley homered
      ["BB", 20, "Reached on a hit"], // Hicklen homered, no walk
    ]);
    expect(a).toMatchObject({ base: 285, early: 50, perfect: false, total: 335 });
    const b = (await game.getCard(ids.Bob, D1)).result!;
    expect(b.slots.map((x) => x.pts)).toEqual([40, 100, 40, 100]);
    expect(b.total).toBe(320);
    const c = (await game.getCard(ids.Carol, D1)).result!;
    expect(c).toMatchObject({ fullCard: false, base: 40, total: 50 });
    const lines = await game.dayLines(D1);
    const team = (id: number) => lines.filter((l) => l.teamId === id);
    const sum = (id: number, k: "h" | "hr") => team(id).reduce((n, l) => n + l[k], 0);
    // Real totals from MLB's line scores: ATL 5 + 5 hits over two games, MIN 5, TB 6, TOR 9, DET 9.
    expect([sum(ATL, "h"), sum(142, "h"), sum(139, "h"), sum(141, "h"), sum(116, "h")]).toEqual([10, 5, 6, 9, 9]);
    expect(sum(ATL, "hr")).toBe(4);
  });
});

describe("spring exhibitions against national teams", () => {
  it("keeps the games but offers only MLB players", async () => {
    at("2026-03-04T12:00:00Z");
    const s = await game.getSlate(D4);
    expect(s.games).toHaveLength(20);
    const dom = s.games.find((g) => g.gamePk === 836150)!;
    expect(dom).toMatchObject({ gameType: "E", tie: true, away: { abbr: "DET" }, home: { abbr: "DOM", nonMlb: true } });
    const nonMlb = new Set(s.games.flatMap((g) => [g.away, g.home]).filter((t) => t.nonMlb).map((t) => t.id));
    expect(nonMlb.size).toBe(15);
    expect(s.hitters.length).toBeGreaterThan(0);
    expect(s.hitters.some((h) => nonMlb.has(h.teamId))).toBe(false);
    // Detroit plays Panama at 1:05 PM ET and the Dominican Republic at 2:05 PM ET: picks lock at the first.
    expect(new Set(s.hitters.filter((h) => h.teamId === 116).map((h) => h.gamePk))).toEqual(new Set([831433]));
  });
});
