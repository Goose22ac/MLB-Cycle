import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DailyBoard } from "@/components/Board";
import ResultView, { WhoDidIt } from "@/components/ResultView";
import { currentUser } from "@/lib/auth";
import { formatDay, gameDay, isDate } from "@/lib/clock";
import { dailyLeaderboard, dayLines, getCard, getSlate, isDayScored } from "@/lib/game";
import { teamAbbrs } from "@/lib/labels";
import { scoreIfDue } from "@/lib/lazy";

export const dynamic = "force-dynamic";

export default async function DayPage({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  if (!isDate(date) || date > gameDay()) notFound();
  await scoreIfDue();
  const scored = await isDayScored(date);
  if (!scored && date === gameDay()) redirect("/");
  const user = await currentUser();
  const slate = await getSlate(date);
  const card = user ? await getCard(user.id, date, slate) : null;

  if (!scored) {
    return (
      <div className="stack">
        <header className="page"><div><h1>{formatDay(date)}</h1><div className="sub">Scores post once the last game of the day is final.</div></div></header>
        {card && Object.keys(card.slots).length > 0 && (
          <div className="panel">
            <div className="lab">Your picks</div>
            <ul>{Object.values(card.slots).map((s) => <li key={s!.slot}>{s!.slot}: {s!.name} ({s!.team})</li>)}</ul>
          </div>
        )}
      </div>
    );
  }

  const lines = await dayLines(date);
  const lineMap = new Map(lines.map((l) => [l.id, l]));
  const board = await dailyLeaderboard(date);
  return (
    <div className="stack">
      <header className="page">
        <div><h1>{formatDay(date)}</h1><div className="sub">Final results · {board.length} {board.length === 1 ? "player" : "players"}</div></div>
        <Link className="lab" href="/leaderboard">All-time leaderboard</Link>
      </header>
      {card?.result ? <ResultView card={card} lines={lineMap} /> : <p className="sub">{user ? "You didn't make picks for this day." : <><Link href="/login">Sign in</Link> to see your card.</>}</p>}
      <section className="panel">
        <h2>Daily leaderboard</h2>
        <DailyBoard rows={board} me={user?.display} />
      </section>
      <section>
        <h2>Who actually did it</h2>
        <WhoDidIt lines={lines} teamAbbr={teamAbbrs(slate)} />
      </section>
    </div>
  );
}
