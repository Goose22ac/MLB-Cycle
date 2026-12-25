import { HIT_SLOTS, POINTS, SLOTS, streakMultiplier, type Slot } from "./config";
import type { BatLine, CardScore, Picks, SlotResult } from "./types";

type Field = "h1" | "d" | "t" | "hr";
const FIELD: Record<Exclude<Slot, "BB">, Field> = { "1B": "h1", "2B": "d", "3B": "t", HR: "hr" };

function count(l: BatLine | undefined, f: Field): number {
  if (!l) return 0;
  if (f === "h1") return l.h - l.d - l.t - l.hr;
  return l[f];
}

export interface DayStats {
  lines: Map<number, BatLine>; // player id -> that day's batting (doubleheaders summed)
  byTeam: Map<number, BatLine[]>; // team id -> every batting line for that team
  postponedTeams: Set<number>; // teams whose every game that day was postponed or cancelled
}

export function buildDayStats(lines: BatLine[], postponedTeams: Iterable<number> = []): DayStats {
  const byId = new Map<number, BatLine>();
  for (const l of lines) {
    const prev = byId.get(l.id);
    if (prev) {
      byId.set(l.id, { ...prev, pa: prev.pa + l.pa, h: prev.h + l.h, d: prev.d + l.d, t: prev.t + l.t, hr: prev.hr + l.hr, bb: prev.bb + l.bb });
    } else byId.set(l.id, { ...l });
  }
  const byTeam = new Map<number, BatLine[]>();
  for (const l of byId.values()) {
    const arr = byTeam.get(l.teamId) ?? [];
    arr.push(l);
    byTeam.set(l.teamId, arr);
  }
  return { lines: byId, byTeam, postponedTeams: new Set(postponedTeams) };
}

/** Score one slot. teamId is the team the player was listed with on the slate. */
export function scoreSlot(slot: Slot, playerId: number, teamId: number, day: DayStats): { pts: number; why: string } {
  if (day.postponedTeams.has(teamId)) return { pts: 0, why: "Game postponed" };
  const me = day.lines.get(playerId);
  const mates = (day.byTeam.get(teamId) ?? []).filter((l) => l.id !== playerId);
  if (slot === "BB") {
    if (me && me.bb > 0) return { pts: POINTS.eyeWalk, why: "Walked" };
    if (me && me.h > 0) return { pts: POINTS.eyeHit, why: "Reached on a hit" };
    if (mates.some((l) => l.bb > 0)) return { pts: POINTS.eyeTeammateWalk, why: "Teammate walked" };
    return { pts: POINTS.none, why: "No walk" };
  }
  const f = FIELD[slot];
  if (count(me, f) > 0) return { pts: POINTS.exact, why: "Exact" };
  if (me && me.h > 0) return { pts: POINTS.playerOtherHit, why: "Different hit" };
  if (mates.some((l) => count(l, f) > 0)) return { pts: POINTS.teammateExact, why: "Teammate did it" };
  if (mates.some((l) => l.h > 0)) return { pts: POINTS.teammateAnyHit, why: "Teammate hit" };
  return { pts: POINTS.none, why: me && me.pa > 0 ? "Nothing" : "Did not bat" };
}

export interface PickInput {
  playerId: number;
  teamId: number;
  early: boolean; // saved before the day's first pitch
}

export function isFullCard(picks: Partial<Record<Slot, unknown>>): boolean {
  return HIT_SLOTS.every((s) => picks[s] != null);
}

export function scoreCard(picks: Partial<Record<Slot, PickInput>>, day: DayStats, streak: number): CardScore {
  const slots: SlotResult[] = [];
  for (const s of SLOTS) {
    const p = picks[s];
    if (!p) continue;
    const r = scoreSlot(s, p.playerId, p.teamId, day);
    slots.push({ slot: s, playerId: p.playerId, pts: r.pts, why: r.why, early: p.early });
  }
  const base = slots.reduce((a, r) => a + r.pts, 0);
  const early = slots.filter((r) => r.early).length * POINTS.earlyPerSlot;
  const perfect = HIT_SLOTS.every((s) => slots.find((r) => r.slot === s && r.pts === POINTS.exact));
  const perfectBonus = perfect ? POINTS.perfectCycle : 0;
  const subtotal = base + early + perfectBonus;
  const multiplier = streakMultiplier(streak);
  return { slots, base, early, perfect, perfectBonus, subtotal, streak, multiplier, total: Math.round(subtotal * multiplier) };
}

export type { Picks };
