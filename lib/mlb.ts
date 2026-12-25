// Thin client for the public MLB Stats API (statsapi.mlb.com). No key needed.
// Set MLB_FIXTURES_DIR to read saved JSON instead (local testing only).
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { BatLine, Game, GameState } from "./types";

const BASE = "https://statsapi.mlb.com/api/v1";

async function getJson(url: string, fixture: string, revalidate: number): Promise<any> {
  const dir = process.env.MLB_FIXTURES_DIR;
  if (dir) {
    try {
      return JSON.parse(await readFile(path.join(dir, fixture), "utf8"));
    } catch {
      return null;
    }
  }
  const res = await fetch(url, { next: { revalidate }, headers: { accept: "application/json" } } as RequestInit);
  if (!res.ok) throw new Error(`MLB Stats API ${res.status} for ${url}`);
  return res.json();
}

function toState(status: any): GameState {
  const detailed: string = status?.detailedState ?? "";
  const coded: string = status?.codedGameState ?? "";
  if (/postponed|cancel/i.test(detailed) || coded === "D" || coded === "C") return "postponed";
  if (status?.abstractGameState === "Final") return "final";
  if (status?.abstractGameState === "Live") return "live";
  return "scheduled";
}

export async function getSchedule(date: string): Promise<Game[]> {
  const fields = "dates,games,gamePk,gameDate,officialDate,gameType,status,abstractGameState,detailedState,codedGameState,teams,away,home,team,id,abbreviation";
  const url = `${BASE}/schedule?sportId=1&date=${date}&hydrate=team&fields=${fields}`;
  const data = await getJson(url, `${date}/schedule.json`, 60);
  const games: any[] = data?.dates?.[0]?.games ?? [];
  return games
    .filter((g) => (g.officialDate ?? date) === date && ["R", "F", "D", "L", "W"].includes(g.gameType ?? "R"))
    .map((g) => ({
      gamePk: g.gamePk,
      start: g.gameDate,
      state: toState(g.status),
      detailed: g.status?.detailedState ?? "",
      away: { id: g.teams.away.team.id, abbr: g.teams.away.team.abbreviation },
      home: { id: g.teams.home.team.id, abbr: g.teams.home.team.abbreviation },
    }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

export interface RosterEntry {
  id: number;
  name: string;
  pos: string;
  isPitcherOnly: boolean;
}

export async function getActiveRoster(teamId: number, date: string): Promise<RosterEntry[]> {
  const url = `${BASE}/teams/${teamId}/roster?rosterType=active&date=${date}&fields=roster,person,id,fullName,position,abbreviation,type`;
  const data = await getJson(url, `${date}/roster-${teamId}.json`, 3600);
  return (data?.roster ?? []).map((r: any) => ({
    id: r.person.id,
    name: r.person.fullName,
    pos: r.position?.abbreviation ?? "",
    isPitcherOnly: r.position?.type === "Pitcher",
  }));
}

/** Batting lines for everyone who came to the plate in a game. */
export async function getBoxscoreLines(gamePk: number, date: string): Promise<BatLine[]> {
  const fields = "teams,away,home,team,id,players,person,fullName,stats,batting,hits,doubles,triples,homeRuns,baseOnBalls,plateAppearances";
  const url = `${BASE}/game/${gamePk}/boxscore?fields=${fields}`;
  const data = await getJson(url, `${date}/boxscore-${gamePk}.json`, 60);
  if (!data) return [];
  const out: BatLine[] = [];
  for (const side of ["away", "home"] as const) {
    const t = data.teams?.[side];
    if (!t) continue;
    for (const p of Object.values<any>(t.players ?? {})) {
      const b = p.stats?.batting ?? {};
      const pa = b.plateAppearances ?? 0;
      if (!pa) continue;
      out.push({
        id: p.person.id,
        name: p.person.fullName,
        teamId: t.team.id,
        pa,
        h: b.hits ?? 0,
        d: b.doubles ?? 0,
        t: b.triples ?? 0,
        hr: b.homeRuns ?? 0,
        bb: b.baseOnBalls ?? 0,
      });
    }
  }
  return out;
}
