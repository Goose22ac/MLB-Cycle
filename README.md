# MLB Cycle

A daily baseball game. Pick a hitter for the single, double, triple and home run
(plus an optional walk, the "Eye" pick), then score points from that day's real
box scores. Daily and all-time leaderboards.

Built with Next.js (App Router) for Vercel. Game data comes from the free public
MLB Stats API. No paid services are needed.

## How it works

| Piece | Where |
| --- | --- |
| Rules and point values (one place to tune them) | `lib/config.ts` |
| Scoring | `lib/scoring.ts` |
| Today's games and pickable hitters (schedule + active rosters, pitchers left out) | `lib/mlb.ts`, `getSlate` in `lib/game.ts` |
| Saving picks, locks, nightly scoring, streaks, leaderboards | `lib/game.ts` |
| Accounts (username + password, scrypt hashes, session cookie) | `lib/auth.ts` |
| Database (Postgres in production, built-in local Postgres for development) | `lib/db.ts` |
| Pages | `app/` (today's card, `/day/[date]` results, `/leaderboard`, `/login`, `/rules`) |
| Practice mode (replay any 2026 regular-season day; never saved, never on leaderboards or streaks) | `lib/practice.ts`, `lib/practiceDays.ts`, `app/practice/`, `app/api/practice/` |
| Daily job (scores finished days, loads today's games) | `app/api/cron/route.ts`, `vercel.json` |

Game rules as built:

- Each pick locks when that player's game starts. Until then it can be changed.
- Picks saved before the day's first pitch earn +10 each.
- Perfect Cycle (all four hit slots exact) +200.
- Streak: a full card (all four hit slots) on consecutive game days multiplies the
  day's score, +0.1x per day up to 1.5x. Days with no MLB games don't break it.
- Scores post once every game that day is final. Postponed games score 0.
  Doubleheaders count both games.
- Scoring runs when anyone visits after the last out, and once a day from the cron
  job as a backstop.

Practice mode:

- `/practice` lists all 184 game days of the 2026 regular season (Mar 25 to Sep 27). Pick one or
  take a random day; results stay hidden until you reveal them.
- A day's games, rosters and box scores are read from the MLB Stats API the first time anyone
  opens it, then kept in the `practice_days` table. They never go into the daily game's tables.
- Practice cards are scored on request and not saved, so they can't reach picks, results, the
  daily or all-time leaderboards, or streaks. No account needed. Same points as the daily game,
  but no early-pick bonus and no streak multiplier. Best scores per day are kept in the browser.

## Run it locally

```bash
npm install
npm test                 # scoring rules + a full simulated game day
npm run dev              # live MLB data, local database in memory
```

Replay a real day offline (Sat Aug 15, 2026). With fixtures, practice mode offers only days that have saved data (here Aug 15):

```bash
MLB_FIXTURES_DIR=fixtures SIM_NOW=2026-08-15T14:00:00Z PGLITE_DIR=.pglite npm run dev
# later, pretend the games are over:
MLB_FIXTURES_DIR=fixtures SIM_NOW=2026-08-16T08:00:00Z PGLITE_DIR=.pglite npm run dev
```

`SIM_NOW` is ignored in production.

## Spring training mode

Set `SLATE_MODE=spring` to play on spring training games (MLB game types S and E)
instead of the regular season, for example for a private test in March. Leave it
unset, or set anything else, for the regular season. How spring is handled:

- Pickable hitters are the 40-man roster, plus non-roster invitees when MLB lists
  them, plus the players the team's box score for that day lists (its whole camp,
  usually filled in close to first pitch). The regular-season active roster would
  leave out the minor leaguers who take most spring at-bats.
- Split squads (one team in two games at once): each hitter is listed once and
  locks at the team's earlier game, since nobody knows ahead of time which squad a
  player joins. He scores from whichever game he plays, and teammates in both games
  count as teammates.
- Games against national or college teams stay on the schedule (their MLB
  opponent's hitters lock at that game), but those teams' players can't be picked.
- Ties and games stopped early count as final.

Replay a real spring day offline (Sun Mar 1, 2026; five teams have batting data, see `scripts/make-spring-fixtures.mjs`):

```bash
SLATE_MODE=spring MLB_FIXTURES_DIR=fixtures SIM_NOW=2026-03-01T15:00:00Z PGLITE_DIR=.pglite npm run dev
```

## Launch checklist (not done yet)

1. Create the GitHub repo and push this folder.
2. Import the repo as a new Vercel project (Hobby plan is free for a non-commercial game).
3. Add a Postgres database from the Vercel Marketplace (Neon's free plan is enough to
   start). It sets `DATABASE_URL`.
4. Add `CRON_SECRET` (any long random string) in the project's environment variables.
5. Deploy, create an account, and check today's card loads.
6. Optional: connect a custom domain.

Known gaps to consider before a wide launch: no password reset (there's no email
service), no rate limiting on sign-in attempts, and ads or affiliate links would need
Vercel's paid plan or another host.
