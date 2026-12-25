import { describe, expect, it } from "vitest";
import { buildDayStats, scoreCard, scoreSlot } from "@/lib/scoring";
import { streakMultiplier } from "@/lib/config";
import type { BatLine } from "@/lib/types";

const L = (id: number, teamId: number, h: number, d = 0, t = 0, hr = 0, bb = 0, pa = 4): BatLine => ({ id, name: "P" + id, teamId, pa, h, d, t, hr, bb });
// Team 1: player 1 singled, player 2 doubled + walked, player 3 nothing. Team 2: player 4 homered. Team 3: hitless.
const day = buildDayStats([L(1, 1, 1), L(2, 1, 1, 1, 0, 0, 1), L(3, 1, 0), L(4, 2, 1, 0, 0, 1), L(5, 3, 0), L(6, 3, 0)], [9]);

describe("scoreSlot", () => {
  it("scores exact, other hit, teammate exact, teammate any hit and nothing", () => {
    expect(scoreSlot("1B", 1, 1, day)).toEqual({ pts: 100, why: "Exact" });
    expect(scoreSlot("2B", 1, 1, day)).toEqual({ pts: 40, why: "Different hit" });
    expect(scoreSlot("2B", 3, 1, day)).toEqual({ pts: 25, why: "Teammate did it" });
    expect(scoreSlot("HR", 3, 1, day)).toEqual({ pts: 10, why: "Teammate hit" });
    expect(scoreSlot("3B", 5, 3, day)).toEqual({ pts: 0, why: "Nothing" });
  });
  it("scores the Eye slot", () => {
    expect(scoreSlot("BB", 2, 1, day).pts).toBe(50);
    expect(scoreSlot("BB", 1, 1, day).pts).toBe(20);
    expect(scoreSlot("BB", 3, 1, day).pts).toBe(10);
    expect(scoreSlot("BB", 4, 2, day).pts).toBe(20);
    expect(scoreSlot("BB", 5, 3, day).pts).toBe(0);
  });
  it("gives zero for a postponed team and for a player who did not bat", () => {
    expect(scoreSlot("1B", 77, 9, day)).toEqual({ pts: 0, why: "Game postponed" });
    expect(scoreSlot("1B", 88, 3, day)).toEqual({ pts: 0, why: "Did not bat" });
  });
  it("sums doubleheader lines", () => {
    const dh = buildDayStats([L(1, 1, 1, 0, 0, 0), L(1, 1, 1, 0, 0, 1)]);
    expect(dh.lines.get(1)).toMatchObject({ h: 2, hr: 1, pa: 8 });
  });
});

describe("scoreCard", () => {
  it("adds early bonus, perfect cycle and streak multiplier", () => {
    const perfectDay = buildDayStats([L(1, 1, 1), L(2, 1, 1, 1), L(3, 2, 1, 0, 1), L(4, 2, 1, 0, 0, 1)]);
    const card = scoreCard(
      { "1B": { playerId: 1, teamId: 1, early: true }, "2B": { playerId: 2, teamId: 1, early: true }, "3B": { playerId: 3, teamId: 2, early: false }, HR: { playerId: 4, teamId: 2, early: true } },
      perfectDay,
      3,
    );
    expect(card.base).toBe(400);
    expect(card.early).toBe(30);
    expect(card.perfect).toBe(true);
    expect(card.subtotal).toBe(630);
    expect(card.multiplier).toBe(1.2);
    expect(card.total).toBe(756);
  });
  it("caps the streak multiplier", () => {
    expect(streakMultiplier(0)).toBe(1);
    expect(streakMultiplier(1)).toBe(1);
    expect(streakMultiplier(2)).toBe(1.1);
    expect(streakMultiplier(6)).toBe(1.5);
    expect(streakMultiplier(40)).toBe(1.5);
  });
});
