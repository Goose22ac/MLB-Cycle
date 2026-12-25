import { HIT_SLOTS, SLATE_TTL_MINUTES, SLOTS, slateMode, type Slot } from "./config";
import { gameDay, now } from "./clock";
import { q } from "./db";
import { getActiveRoster, getBoxscoreLines, getSchedule, getSpringRoster } from "./mlb";
import { buildDayStats, isFullCard, scoreCard, type PickInput } from "./scoring";
import type { BatLine, CardScore, Game, Hitter, Slate } from "./types";

/* ---------- Daily slate: games and pickable hitters ---------- */

export async function buildSlate(date: string): Promise<Slate> {
  const games = await getSchedule(date);
  const playable = games.filter((g) => g.state !== "postponed");
  // A team's hitters lock at its first game of the day. In spring a team often
  // plays two games at once (split squads) and nobody knows ahead of time which
  // squad a player is in, so the earlier game is the safe lock.
  const firstGameOfTeam = new Map<number, Game>();
  const gamesOfTeam = new Map<number, number[]>();
  for (const g of playable) {
    for (const t of [g.away, g.home]) {
      if (t.nonMlb) continue; // national or college team in an exhibition: nobody to pick
      if (!firstGameOfTeam.has(t.id)) firstGameOfTeam.set(t.id, g);
      gamesOfTeam.set(t.id, [...(gamesOfTeam.get(t.id) ?? []), g.gamePk]);
    }
  }
  const teams = [...firstGameOfTeam.entries()];
  const spring = slateMode() === "spring";
  const rosters = await Promise.all(
    teams.map(([id]) => (spring ? getSpringRoster(id, date, gamesOfTeam.get(id) ?? []) : getActiveRoster(id, date)).catch(() => [])),
  );
  const hitters: Hitter[] = [];
  const seen = new Set<number>();
  teams.forEach(([teamId, g], i) => {
    const abbr = g.away.id === teamId ? g.away.abbr : g.home.abbr;
    for (const r of rosters[i]) {
      if (r.isPitcherOnly || seen.has(r.id)) continue;
      seen.add(r.id);
      hitters.push({ id: r.id, name: r.name, teamId, team: abbr, pos: r.pos, gamePk: g.gamePk });
    }
  });
  hitters.sort((a, b) => a.name.localeCompare(b.name));
  return { date, games, hitters, firstPitch: playable[0]?.start ?? null, loadedAt: new Date().toISOString() };
}

export async function getSlate(date: string, opts: { refresh?: boolean } = {}): Promise<Slate> {
  if (!opts.refresh) {
    const rows = await q<{ data: Slate; loaded_at: string }>("select data, loaded_at from slates where date = $1", [date]);
    const row = rows[0];
    if (row) {
      const age = Date.now() - new Date(row.loaded_at).getTime();
      const past = date < gameDay();
      if (past || age < SLATE_TTL_MINUTES * 60_000) return typeof row.data === "string" ? JSON.parse(row.data) : row.data;
    }
  }
  const slate = await buildSlate(date);
  await q(
    "insert into slates (date, data, loaded_at) values ($1, $2, $3) on conflict (date) do update set data = excluded.data, loaded_at = excluded.loaded_at",
    [date, JSON.stringify(slate), slate.loadedAt],
  );
  return slate;
}

export function gameStarted(slate: Slate, gamePk: number, at: Date = now()): boolean {
  const g = slate.games.find((x) => x.gamePk === gamePk);
  if (!g) return true;
  return at.getTime() >= new Date(g.start).getTime();
}

/* ---------- Picks ---------- */

export interface CardSlot {
  slot: Slot;
  playerId: number;
  name: string;
  team: string;
  gamePk: number;
  pickedAt: string;
  locked: boolean;
}

export interface Card {
  date: string;
  slots: Partial<Record<Slot, CardSlot>>;
  result: (CardScore & { fullCard: boolean }) | null;
}

export class PickError extends Error {}

interface PickRow { slot: Slot; player_id: number; team_id: number; game_pk: number; picked_at: string | Date }

async function pickRows(userId: number, date: string): Promise<PickRow[]> {
  return q<PickRow>("select slot, player_id, team_id, game_pk, picked_at from picks where user_id = $1 and date = $2", [userId, date]);
}

const iso = (v: string | Date) => (v instanceof Date ? v.toISOString() : new Date(v).toISOString());

export async function getCard(userId: number, date: string, slate?: Slate): Promise<Card> {
  const s = slate ?? (await getSlate(date));
  const rows = await pickRows(userId, date);
  const byId = new Map(s.hitters.map((h) => [h.id, h]));
  const slots: Card["slots"] = {};
  for (const r of rows) {
    const h = byId.get(r.player_id);
    slots[r.slot] = {
      slot: r.slot,
      playerId: r.player_id,
      name: h?.name ?? `Player ${r.player_id}`,
      team: h?.team ?? "",
      gamePk: r.game_pk,
      pickedAt: iso(r.picked_at),
      locked: gameStarted(s, r.game_pk),
    };
  }
  const res = await q<any>("select * from results where user_id = $1 and date = $2", [userId, date]);
  const r = res[0];
  const result = r ? { ...(typeof r.detail === "string" ? JSON.parse(r.detail) : r.detail), fullCard: r.full_card } : null;
  return { date, slots, result };
}

/**
 * Save changes to today's card. `changes` maps a slot to a player id, or to
 * null to clear it. A slot locks once its player's game starts.
 */
export async function savePicks(userId: number, date: string, changes: Partial<Record<Slot, number | null>>): Promise<Card> {
  const at = now();
  if (date !== gameDay(at)) throw new PickError("Picks are only open for today's games.");
  const slate = await getSlate(date);
  if (!slate.games.length) throw new PickError("There are no games today.");
  const byId = new Map(slate.hitters.map((h) => [h.id, h]));
  const current = new Map((await pickRows(userId, date)).map((r) => [r.slot, r]));

  // Work out the card as it would look after the change, then validate it whole.
  const next = new Map<Slot, number>();
  for (const [slot, r] of current) next.set(slot, r.player_id);
  for (const [slotKey, val] of Object.entries(changes)) {
    const slot = slotKey as Slot;
    if (!SLOTS.includes(slot)) throw new PickError(`Unknown slot ${slotKey}.`);
    const cur = current.get(slot);
    if (cur && cur.player_id === val) continue;
    if (cur && gameStarted(slate, cur.game_pk, at)) throw new PickError(`Your ${slot} pick is locked because that game has started.`);
    if (val == null) next.delete(slot);
    else {
      const h = byId.get(Number(val));
      if (!h) throw new PickError(`That player isn't on today's slate.`);
      if (gameStarted(slate, h.gamePk, at)) throw new PickError(`${h.name}'s game has already started.`);
      next.set(slot, h.id);
    }
  }
  const ids = [...next.values()];
  if (new Set(ids).size !== ids.length) throw new PickError("You can use each player only once.");

  for (const slot of SLOTS) {
    const cur = current.get(slot);
    const want = next.get(slot);
    if (cur && want === cur.player_id) continue;
    if (cur && want == null) {
      await q("delete from picks where user_id = $1 and date = $2 and slot = $3", [userId, date, slot]);
    } else if (want != null) {
      const h = byId.get(want)!;
      await q(
        `insert into picks (user_id, date, slot, player_id, team_id, game_pk, picked_at) values ($1,$2,$3,$4,$5,$6,$7)
         on conflict (user_id, date, slot) do update set player_id = excluded.player_id, team_id = excluded.team_id, game_pk = excluded.game_pk, picked_at = excluded.picked_at`,
        [userId, date, slot, h.id, h.teamId, h.gamePk, at.toISOString()],
      );
    }
  }
  return getCard(userId, date, slate);
}

/* ---------- Scoring ---------- */

export function dayIsOver(slate: Slate, at: Date = now()): boolean {
  if (!slate.games.length) return false;
  return slate.games.every((g) => g.state === "postponed" || (g.state === "final" && at.getTime() >= new Date(g.start).getTime()));
}

async function previousScoredDay(date: string): Promise<string | null> {
  const rows = await q<{ date: string }>("select date from days where date < $1 order by date desc limit 1", [date]);
  return rows[0]?.date ?? null;
}

/** Score every card for a day once all its games are final. Safe to run again. */
export async function scoreDay(date: string): Promise<{ scored: number } | { notReady: true }> {
  const slate = await getSlate(date, { refresh: true });
  if (!dayIsOver(slate)) return { notReady: true };

  const live = slate.games.filter((g) => g.state !== "postponed");
  const lines: BatLine[] = (await Promise.all(live.map((g) => getBoxscoreLines(g.gamePk, date)))).flat();
  const playingTeams = new Set(live.flatMap((g) => [g.away.id, g.home.id]));
  const postponedTeams = slate.games.filter((g) => g.state === "postponed").flatMap((g) => [g.away.id, g.home.id]).filter((t) => !playingTeams.has(t));
  const day = buildDayStats(lines, postponedTeams);

  const prev = await previousScoredDay(date);
  const prevStreaks = new Map<number, { full: boolean; streak: number }>();
  if (prev) {
    for (const r of await q<{ user_id: number; full_card: boolean; streak: number }>("select user_id, full_card, streak from results where date = $1", [prev])) {
      prevStreaks.set(r.user_id, { full: r.full_card, streak: r.streak });
    }
  }

  const all = await q<PickRow & { user_id: number }>("select user_id, slot, player_id, team_id, game_pk, picked_at from picks where date = $1", [date]);
  const byUser = new Map<number, PickRow[]>();
  for (const r of all) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r]);

  const firstPitch = slate.firstPitch ? new Date(slate.firstPitch).getTime() : Infinity;
  const scoredAt = now().toISOString();
  for (const [userId, rows] of byUser) {
    const picks: Partial<Record<Slot, PickInput>> = {};
    for (const r of rows) picks[r.slot] = { playerId: r.player_id, teamId: r.team_id, early: new Date(r.picked_at).getTime() < firstPitch };
    const full = isFullCard(picks);
    const p = prevStreaks.get(userId);
    const streak = full ? (p?.full ? p.streak + 1 : 1) : 0;
    const card = scoreCard(picks, day, streak);
    await q(
      `insert into results (user_id, date, full_card, base, early, perfect, subtotal, streak, multiplier, total, detail, scored_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       on conflict (user_id, date) do update set full_card = excluded.full_card, base = excluded.base, early = excluded.early,
         perfect = excluded.perfect, subtotal = excluded.subtotal, streak = excluded.streak, multiplier = excluded.multiplier,
         total = excluded.total, detail = excluded.detail, scored_at = excluded.scored_at`,
      [userId, date, full, card.base, card.early, card.perfect, card.subtotal, card.streak, card.multiplier, card.total, JSON.stringify(card), scoredAt],
    );
  }
  await q(
    "insert into days (date, scored_at, lines) values ($1, $2, $3) on conflict (date) do update set scored_at = excluded.scored_at, lines = excluded.lines",
    [date, scoredAt, JSON.stringify([...day.lines.values()])],
  );
  return { scored: byUser.size };
}

/** Score past days that have picks but no results yet, oldest first. */
export async function scorePending(): Promise<string[]> {
  const today = gameDay();
  const dates = await q<{ date: string }>(
    "select distinct p.date from picks p left join days d on d.date = p.date where d.date is null and p.date <= $1 order by p.date",
    [today],
  );
  const done: string[] = [];
  for (const { date } of dates) {
    const r = await scoreDay(date);
    if ("notReady" in r) break; // keep days in order so streaks stay right
    done.push(date);
  }
  return done;
}

export async function isDayScored(date: string): Promise<boolean> {
  return (await q("select 1 from days where date = $1", [date])).length > 0;
}

export async function dayLines(date: string): Promise<BatLine[]> {
  const rows = await q<{ lines: BatLine[] | string }>("select lines from days where date = $1", [date]);
  const l = rows[0]?.lines;
  return !l ? [] : typeof l === "string" ? JSON.parse(l) : l;
}

/* ---------- Leaderboards ---------- */

export interface DailyRow { rank: number; display: string; total: number; base: number; early: number; perfect: boolean; multiplier: number; streak: number }
export interface AllTimeRow { rank: number; display: string; total: number; days: number; best: number; perfects: number; streak: number }

function rank<T extends { total: number }>(rows: Omit<T, "rank">[]): T[] {
  let last = NaN, r = 0;
  return rows.map((row, i) => {
    if (row.total !== last) { r = i + 1; last = row.total; }
    return { ...row, rank: r } as unknown as T;
  });
}

export async function dailyLeaderboard(date: string, limit = 100): Promise<DailyRow[]> {
  const rows = await q<any>(
    `select u.display, r.total, r.base, r.early, r.perfect, r.multiplier, r.streak from results r join users u on u.id = r.user_id
     where r.date = $1 order by r.total desc, r.perfect desc, u.display limit $2`,
    [date, limit],
  );
  return rank<DailyRow>(rows.map((x: any) => ({ display: x.display, total: Number(x.total), base: Number(x.base), early: Number(x.early), perfect: x.perfect, multiplier: Number(x.multiplier), streak: Number(x.streak) })));
}

export async function allTimeLeaderboard(limit = 100): Promise<AllTimeRow[]> {
  const latest = (await q<{ date: string }>("select max(date) as date from days"))[0]?.date ?? null;
  const rows = await q<any>(
    `select u.display, sum(r.total)::int as total, count(*)::int as days, max(r.total)::int as best,
            sum(case when r.perfect then 1 else 0 end)::int as perfects,
            max(case when r.date = $1 then r.streak else 0 end)::int as streak
     from results r join users u on u.id = r.user_id group by u.id, u.display
     order by total desc, u.display limit $2`,
    [latest, limit],
  );
  return rank<AllTimeRow>(rows.map((x: any) => ({ display: x.display, total: Number(x.total), days: Number(x.days), best: Number(x.best), perfects: Number(x.perfects), streak: Number(x.streak) })));
}

export async function scoredDays(limit = 30): Promise<string[]> {
  return (await q<{ date: string }>("select date from days order by date desc limit $1", [limit])).map((r) => r.date);
}

export { HIT_SLOTS };
