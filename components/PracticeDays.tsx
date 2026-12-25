"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { readPlayed } from "./practiceStore";

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Every practice day, grouped by month. Days played on this device show their best score. */
export default function PracticeDays({ days }: { days: { date: string; games: number }[] }) {
  const [played, setPlayed] = useState<Record<string, number>>({});
  useEffect(() => setPlayed(readPlayed()), []);
  const months = new Map<string, typeof days>();
  for (const d of days) {
    const m = d.date.slice(0, 7);
    months.set(m, [...(months.get(m) ?? []), d]);
  }
  if (!days.length) return <p className="note">No practice days are available right now.</p>;
  return (
    <div className="pdays">
      {[...months].map(([m, list]) => (
        <div key={m} className="pmonth">
          <div className="lab">{MONTH[Number(m.slice(5)) - 1]}</div>
          <div className="pchips">
            {list.map((d) => {
              const best = played[d.date];
              return (
                <Link key={d.date} href={`/practice/${d.date}`} className={best != null ? "done" : ""} title={`${d.games} games${best != null ? ` · your best ${best}` : ""}`}>
                  {Number(d.date.slice(8))}
                  {best != null && <small>{best}</small>}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
      {Object.keys(played).length > 0 && <p className="note">Days you've played on this device show your best practice score.</p>}
    </div>
  );
}
