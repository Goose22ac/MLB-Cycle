import Link from "next/link";
import { AllTimeBoard, DailyBoard } from "@/components/Board";
import { currentUser } from "@/lib/auth";
import { formatDay, isDate } from "@/lib/clock";
import { allTimeLeaderboard, dailyLeaderboard, scoredDays } from "@/lib/game";
import { scoreIfDue } from "@/lib/lazy";

export const dynamic = "force-dynamic";

export default async function Leaderboard({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await scoreIfDue();
  const { date } = await searchParams;
  const user = await currentUser();
  const days = await scoredDays(14);
  const pick = isDate(date) && days.includes(date) ? date : null;
  return (
    <div className="stack">
      <header className="page"><div><h1>Leader<span>board</span></h1><div className="sub">{pick ? formatDay(pick) : "All-time totals, streak bonuses included"}</div></div></header>
      <nav className="tabs" aria-label="Leaderboard views">
        <Link href="/leaderboard" className={!pick ? "on" : ""}>All-time</Link>
        {days.map((d) => <Link key={d} href={`/leaderboard?date=${d}`} className={pick === d ? "on" : ""}>{d.slice(5)}</Link>)}
      </nav>
      <section className="panel">
        {pick ? <DailyBoard rows={await dailyLeaderboard(pick)} me={user?.display} /> : <AllTimeBoard rows={await allTimeLeaderboard()} me={user?.display} />}
      </section>
      {pick && <Link href={`/day/${pick}`}>See that day's results and box score leaders</Link>}
    </div>
  );
}
