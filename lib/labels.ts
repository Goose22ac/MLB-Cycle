import { formatTime } from "./clock";
import type { Slate } from "./types";

/** "NYY @ TOR · 3:07 PM ET" for each hitter, keyed by player id. */
export function hitterLabels(slate: Slate): Map<number, string> {
  const games = new Map(slate.games.map((g) => [g.gamePk, g]));
  const out = new Map<number, string>();
  for (const h of slate.hitters) {
    const g = games.get(h.gamePk);
    if (!g) continue;
    const vs = g.away.id === h.teamId ? `${h.team} @ ${g.home.abbr}` : `${h.team} vs ${g.away.abbr}`;
    out.set(h.id, `${vs} · ${formatTime(g.start)}`);
  }
  return out;
}

export function teamAbbrs(slate: Slate): Map<number, string> {
  const m = new Map<number, string>();
  for (const g of slate.games) { m.set(g.away.id, g.away.abbr); m.set(g.home.id, g.home.abbr); }
  return m;
}
