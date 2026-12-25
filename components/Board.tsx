import type { AllTimeRow, DailyRow } from "@/lib/game";

export function DailyBoard({ rows, me }: { rows: DailyRow[]; me?: string }) {
  if (!rows.length) return <p className="sub">No scored cards yet.</p>;
  return (
    <div className="scroll"><table className="board">
      <thead><tr><th>#</th><th>Player</th><th className="n opt">Picks</th><th className="n opt">Bonus</th><th className="n">Streak</th><th className="n">Total</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.display} className={r.display === me ? "me" : ""}>
            <td>{r.rank}</td><td className="name">{r.display}{r.perfect ? <span className="tag"> · Perfect</span> : ""}</td>
            <td className="n opt">{r.base}</td><td className="n opt">{r.early + (r.perfect ? 200 : 0)}</td>
            <td className="n">{r.multiplier > 1 ? `${r.multiplier}x` : "-"}</td><td className="n"><b>{r.total}</b></td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}

export function AllTimeBoard({ rows, me }: { rows: AllTimeRow[]; me?: string }) {
  if (!rows.length) return <p className="sub">No scored cards yet.</p>;
  return (
    <div className="scroll"><table className="board">
      <thead><tr><th>#</th><th>Player</th><th className="n opt">Days</th><th className="n">Best</th><th className="n opt">Perfect</th><th className="n">Streak</th><th className="n">Total</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.display} className={r.display === me ? "me" : ""}>
            <td>{r.rank}</td><td className="name">{r.display}</td><td className="n opt">{r.days}</td><td className="n">{r.best}</td>
            <td className="n opt">{r.perfects}</td><td className="n">{r.streak || "-"}</td><td className="n"><b>{r.total}</b></td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}
