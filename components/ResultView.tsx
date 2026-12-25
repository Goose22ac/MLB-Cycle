import Diamond from "./Diamond";
import type { Card } from "@/lib/game";
import type { BatLine } from "@/lib/types";
import type { Slot } from "@/lib/config";

function line(l?: BatLine): string {
  if (!l) return "Did not bat";
  const s = l.h - l.d - l.t - l.hr;
  const parts: string[] = [];
  if (s) parts.push(`${s}x 1B`);
  if (l.d) parts.push(`${l.d}x 2B`);
  if (l.t) parts.push(`${l.t}x 3B`);
  if (l.hr) parts.push(`${l.hr}x HR`);
  if (l.bb) parts.push(`${l.bb}x BB`);
  return `${l.h} H` + (parts.length ? " · " + parts.join(", ") : "");
}

export default function ResultView({ card, lines }: { card: Card; lines: Map<number, BatLine> }) {
  const r = card.result!;
  const scores = Object.fromEntries(r.slots.map((s) => [s.slot, s.pts])) as Partial<Record<Slot, number>>;
  const names = Object.fromEntries(Object.values(card.slots).map((s) => [s!.slot, s!.name.split(" ").slice(-1)[0]]));
  const verdict = r.perfect ? "Perfect Cycle" : r.total >= 400 ? "Big day" : r.total >= 250 ? "Solid card" : "Tough slate";
  return (
    <div className="grid">
      <section className="panel diamond"><Diamond names={names} scores={scores} /></section>
      <section>
        <div className="panel total">
          <div><div className="lab">Your score</div><div className="num">{r.total} <small>pts</small></div></div>
          <div className="lab">{verdict}</div>
        </div>
        <div className="rows">
          {r.slots.map((s) => {
            const pick = card.slots[s.slot];
            return (
              <div key={s.slot} className={`row p${s.pts}`}>
                <div className="key">{s.slot}</div>
                <div>
                  <div className="who">{pick?.name} <span className="line">{pick?.team}</span></div>
                  <div className="line">{line(lines.get(s.playerId))}{s.early ? " · early +10" : ""}</div>
                </div>
                <div><div className="pts">{s.pts}</div><div className="why">{s.why}</div></div>
              </div>
            );
          })}
          {r.early > 0 && <div className="row bonus"><div className="key">+</div><div className="who">Early picks</div><div className="pts">{r.early}</div></div>}
          {r.perfect && <div className="row bonus"><div className="key">+</div><div className="who">Perfect Cycle bonus</div><div className="pts">{r.perfectBonus}</div></div>}
          {r.multiplier > 1 && <div className="row bonus"><div className="key">x</div><div className="who">{r.streak}-day streak</div><div className="pts">{r.multiplier}x</div></div>}
        </div>
        {!card.result!.fullCard && <p className="note">This card didn't have all four hit slots, so it didn't count toward a streak.</p>}
      </section>
    </div>
  );
}

export function WhoDidIt({ lines, teamAbbr }: { lines: BatLine[]; teamAbbr: Map<number, string> }) {
  const list = (f: "t" | "hr" | "d" | "bb", n: number) => {
    const a = lines.filter((l) => l[f] > 0).sort((x, y) => y[f] - x[f]);
    return (
      <>
        {a.slice(0, n).map((l, i) => (
          <span key={l.id}>{i ? ", " : ""}{l.name} <span className="c">{teamAbbr.get(l.teamId) ?? ""}{l[f] > 1 ? ` x${l[f]}` : ""}</span></span>
        ))}
        {a.length > n && <span className="c"> +{a.length - n} more</span>}
        <span className="c"> ({a.length} players)</span>
      </>
    );
  };
  return (
    <div className="rv">
      <div><span className="lab">3B</span>{list("t", 10)}</div>
      <div><span className="lab">HR</span>{list("hr", 30)}</div>
      <div><span className="lab">2B</span>{list("d", 12)}</div>
      <div><span className="lab">BB</span>{list("bb", 12)}</div>
    </div>
  );
}
