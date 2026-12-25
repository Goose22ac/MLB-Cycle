import Link from "next/link";
import { notFound } from "next/navigation";
import PracticeCard from "@/components/PracticeCard";
import { formatDay, isDate } from "@/lib/clock";
import { hitterLabels } from "@/lib/labels";
import { getPracticeSlate, isPracticeDay, PracticeError } from "@/lib/practice";

export const dynamic = "force-dynamic";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default async function PracticeDayPage({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  if (!isDate(date) || !isPracticeDay(date)) notFound();
  let slate;
  try {
    slate = await getPracticeSlate(date);
  } catch (e) {
    if (!(e instanceof PracticeError)) console.error(e);
    return (
      <div className="stack">
        <header className="page"><div><h1>Practice</h1><div className="sub"><b>{formatDay(date)}</b></div></div></header>
        <div className="panel"><p className="err">{e instanceof PracticeError ? e.message : "We couldn't load that day from MLB. Try again in a minute."}</p><p><Link href="/practice">Pick another day</Link></p></div>
      </div>
    );
  }
  const labels = hitterLabels(slate);
  const live = slate.games.filter((g) => g.state !== "postponed");
  return (
    <div className="stack">
      <header className="page">
        <div>
          <h1>Practice <span>mode</span></h1>
          <div className="sub"><b>{formatDay(date)}</b> · {live.length} games · results stay hidden until you reveal them</div>
        </div>
        <div className="lab"><Link href="/practice">All days</Link> · <Link href="/practice/random">Random day</Link></div>
      </header>
      <PracticeCard
        date={date}
        hitters={slate.hitters.map((h) => ({ id: h.id, name: h.name, team: h.team, teamId: h.teamId, gamePk: h.gamePk, label: labels.get(h.id) ?? h.team, key: norm(h.name) }))}
        teams={slate.games.flatMap((g) => [[g.away.id, g.away.abbr], [g.home.id, g.home.abbr]] as [number, string][])}
      />
      <div className="panel">
        <div className="lab">Games that day</div>
        <div className="games">
          {slate.games.map((g) => (
            <span key={g.gamePk}>{g.away.abbr} @ {g.home.abbr}{g.state === "postponed" ? " · PPD" : ""}</span>
          ))}
        </div>
        <p className="note">Practice uses the daily game's points. It never counts toward the leaderboards or your streak, and there is no early-pick bonus.</p>
      </div>
    </div>
  );
}
