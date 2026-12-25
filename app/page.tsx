import Link from "next/link";
import { redirect } from "next/navigation";
import PickCard from "@/components/PickCard";
import RulesText from "@/components/RulesText";
import { currentUser } from "@/lib/auth";
import { formatDay, formatTime, gameDay, now } from "@/lib/clock";
import { getCard, getSlate, isDayScored, scoredDays } from "@/lib/game";
import { hitterLabels } from "@/lib/labels";
import { scoreIfDue } from "@/lib/lazy";

export const dynamic = "force-dynamic";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default async function Home() {
  await scoreIfDue();
  const today = gameDay();
  if (await isDayScored(today)) redirect(`/day/${today}`);
  const user = await currentUser();

  let slate;
  try {
    slate = await getSlate(today);
  } catch (e) {
    console.error(e);
    return (
      <header className="page"><div><h1>MLB <span>Cycle</span></h1><div className="sub">We couldn't load today's games from MLB. Refresh in a minute.</div></div></header>
    );
  }

  if (!slate.games.length) {
    const last = (await scoredDays(1))[0];
    return (
      <div className="stack">
        <header className="page"><div><h1>MLB <span>Cycle</span></h1><div className="sub"><b>{formatDay(today)}</b> · no MLB games today</div></div></header>
        <div className="panel">
          <h2>No games today</h2>
          <p className="sub">A new card opens on the next day with MLB games. {last ? <>See the last results on <Link href={`/day/${last}`}>{formatDay(last)}</Link>.</> : null}</p>
          <p className="sub">Want to play now? <Link href="/practice">Practice on a real day from the 2026 season</Link>. Practice scores don't count toward the leaderboards.</p>
          <RulesText />
        </div>
      </div>
    );
  }

  const labels = hitterLabels(slate);
  const card = user ? await getCard(user.id, today, slate) : null;
  const live = slate.games.filter((g) => g.state !== "postponed");
  return (
    <div className="stack">
      <header className="page">
        <div>
          <h1>MLB <span>Cycle</span></h1>
          <div className="sub"><b>{formatDay(today)}</b> · {live.length} games · first pitch {slate.firstPitch ? formatTime(slate.firstPitch) : "TBD"}</div>
        </div>
        <div className="lab">{user ? "Make your picks" : <Link href="/login">Sign in to play</Link>}</div>
      </header>
      <PickCard
        date={today}
        signedIn={!!user}
        serverNow={now().toISOString()}
        firstPitch={slate.firstPitch}
        firstPitchLabel={slate.firstPitch ? formatTime(slate.firstPitch) : ""}
        games={slate.games.map((g) => ({ gamePk: g.gamePk, start: g.start }))}
        hitters={slate.hitters.map((h) => ({ id: h.id, name: h.name, team: h.team, gamePk: h.gamePk, label: labels.get(h.id) ?? h.team, key: norm(h.name) }))}
        initial={Object.fromEntries(Object.entries(card?.slots ?? {}).map(([k, s]) => [k, { playerId: s!.playerId, name: s!.name, team: s!.team, gamePk: s!.gamePk, pickedAt: s!.pickedAt }]))}
      />
      <div className="panel">
        <div className="lab">Today's games</div>
        <div className="games">
          {slate.games.map((g) => (
            <span key={g.gamePk} className={g.state === "live" ? "live" : g.state === "final" ? "done" : ""}>
              {g.away.abbr} @ {g.home.abbr} · {g.state === "postponed" ? "PPD" : g.state === "final" ? "Final" : g.state === "live" ? "Live" : formatTime(g.start)}
            </span>
          ))}
        </div>
        <RulesText />
      </div>
      <p className="src">Games, rosters and box scores come from the MLB Stats API. Scores post once the last game of the day is final.</p>
    </div>
  );
}
