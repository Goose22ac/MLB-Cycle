import type { AllTimeRow, DailyRow } from "@/lib/game";

export function DailyBoard({ rows, me }: { rows: DailyRow[]; me?: string }) {
  if (!rows.length) return <p className="sub">No scored cards yet.</p>;
  return (
    <table className="board">
      <thead><tr><th>#</th><th>Player</th><th className="n">Picks</th><th className="n">Bonus</th><th className="n">Streak</th><th className="n">Total</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.display} className={r.display === me ? "me" : ""}>
            <td>{r.rank}</td><td>{r.display}{r.perfect ? " · Perfect" : ""}</td>
            <td className="n">{r.base}</td><td className="n">{r.early + (r.perfect ? 200 : 0)}</td>
            <td className="n">{r.multiplier > 1 ? `${r.multiplier}x` : "-"}</td><td className="n"><b>{r.total}</b></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function AllTimeBoard({ rows, me }: { rows: AllTimeRow[]; me?: string }) {
  if (!rows.length) return <p className="sub">No scored cards yet.</p>;
  return (
    <table className="board">
      <thead><tr><th>#</th><th>Player</th><th className="n">Days</th><th className="n">Best</th><th className="n">Perfect</th><th className="n">Streak</th><th className="n">Total</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.display} className={r.display === me ? "me" : ""}>
            <td>{r.rank}</td><td>{r.display}</td><td className="n">{r.days}</td><td className="n">{r.best}</td>
            <td className="n">{r.perfects}</td><td className="n">{r.streak || "-"}</td><td className="n"><b>{r.total}</b></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
