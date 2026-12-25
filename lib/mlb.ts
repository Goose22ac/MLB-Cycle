// Thin client for the public MLB Stats API (statsapi.mlb.com). No key needed.
// Set MLB_FIXTURES_DIR to read saved JSON instead (local testing only).
import { readFile } from "node:fs/promises";
import path from "node:path";
import { GAME_TYPES, slateMode } from "./config";
import type { BatLine, Game, GameState, TeamRef } from "./types";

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

function teamRef(t: any): TeamRef {
  const ref: TeamRef = { id: t.id, abbr: t.abbreviation };
  // Spring exhibitions include national and college teams (sport id other than 1).
  const sport = t.sport?.id;
  if (sport != null && sport !== 1) ref.nonMlb = true;
  return ref;
}

/** The day's games of the types the current SLATE_MODE plays (regular season by default). */
export async function getSchedule(date: string): Promise<Game[]> {
  const mode = slateMode();
  const types = GAME_TYPES[mode];
  const fields = "dates,games,gamePk,gameDate,officialDate,gameType,status,abstractGameState,detailedState,codedGameState,teams,away,home,team,id,abbreviation,sport,isTie";
  // Spring games have to be asked for by type; the regular-season request is left as it was.
  const typeParam = mode === "spring" ? `&gameType=${types.join(",")}` : "";
  const url = `${BASE}/schedule?sportId=1&date=${date}${typeParam}&hydrate=team&fields=${fields}`;
  const data = await getJson(url, `${date}/schedule.json`, 60);
  const games: any[] = data?.dates?.[0]?.games ?? [];
  return games
    .filter((g) => (g.officialDate ?? date) === date && types.includes(g.gameType ?? "R"))
    .map((g) => {
      const game: Game = {
        gamePk: g.gamePk,
        start: g.gameDate,
        state: toState(g.status),
        detailed: g.status?.detailedState ?? "",
        away: teamRef(g.teams.away.team),
        home: teamRef(g.teams.home.team),
      };
      if (mode === "spring") {
        game.gameType = g.gameType;
        if (g.isTie) game.tie = true;
      }
      return game;
    })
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

const toEntry = (person: any, position: any): RosterEntry => ({
  id: person.id,
  name: person.fullName,
  pos: position?.abbreviation ?? "",
  isPitcherOnly: position?.type === "Pitcher",
});

/**
 * Spring training: who a team might send up to bat. The active roster leaves out
 * the non-roster invitees and minor leaguers who take most spring at-bats, so this
 * joins three lists: the 40-man roster, the non-roster invitees (when MLB lists
 * them), and the players the team's box score for that day lists, which is its
 * whole camp. Any of the three may be empty; the box score is often empty until
 * close to first pitch.
 */
export async function getSpringRoster(teamId: number, date: string, gamePks: number[]): Promise<RosterEntry[]> {
  const rf = "roster,person,id,fullName,position,abbreviation,type";
  const season = date.slice(0, 4);
  const lists = await Promise.all([
    getJson(`${BASE}/teams/${teamId}/roster?rosterType=40Man&date=${date}&fields=${rf}`, `${date}/roster-${teamId}.json`, 3600)
      .then((d) => (d?.roster ?? []).map((r: any) => toEntry(r.person, r.position)))
      .catch(() => []),
    getJson(`${BASE}/teams/${teamId}/roster?rosterType=nonRosterInvitees&season=${season}&fields=${rf}`, `${date}/nri-${teamId}.json`, 3600)
      .then((d) => (d?.roster ?? []).map((r: any) => toEntry(r.person, r.position)))
      .catch(() => []),
    ...gamePks.map((pk) => getBoxscorePlayers(pk, date, teamId).catch(() => [])),
  ]);
  const out = new Map<number, RosterEntry>();
  for (const list of lists as RosterEntry[][]) {
    for (const e of list) {
      const prev = out.get(e.id);
      // Keep the first entry, but fill in a position a later list knows.
      if (!prev) out.set(e.id, e);
      else if (!prev.pos && e.pos) out.set(e.id, { ...prev, pos: e.pos, isPitcherOnly: e.isPitcherOnly });
    }
  }
  return [...out.values()];
}

/** Players a box score lists for one team, with or without stats yet. */
async function getBoxscorePlayers(gamePk: number, date: string, teamId: number): Promise<RosterEntry[]> {
  const data = await getJson(`${BASE}/game/${gamePk}/boxscore`, `${date}/boxscore-${gamePk}.json`, 600);
  for (const side of ["away", "home"] as const) {
    const t = data?.teams?.[side];
    if (t?.team?.id !== teamId) continue;
    return Object.values<any>(t.players ?? {}).filter((p) => p?.person?.id).map((p) => toEntry(p.person, p.position));
  }
  return [];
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
