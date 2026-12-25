import Link from "next/link";
import PracticeDays from "@/components/PracticeDays";
import { practiceDays } from "@/lib/practice";

export const dynamic = "force-dynamic";

export default function PracticeHome() {
  const days = practiceDays();
  return (
    <div className="stack">
      <header className="page">
        <div>
          <h1>Practice <span>mode</span></h1>
          <div className="sub">Replay any of {days.length} {days.length === 1 ? "day" : "days"} from the 2026 regular season with real box scores.</div>
        </div>
        {days.length > 0 && <Link className="btn practice-go" href="/practice/random">Random day</Link>}
      </header>
      <div className="panel">
        <p className="sub">Same points as the daily game. Practice scores never count toward the leaderboards or your streak, and there is no early-pick bonus. No account needed.</p>
        <PracticeDays days={days} />
      </div>
    </div>
  );
}
