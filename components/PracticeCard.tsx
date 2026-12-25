"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import Diamond from "./Diamond";
import ResultView, { WhoDidIt } from "./ResultView";
import { savePlayed } from "./practiceStore";
import { SLOTS, SLOT_INFO, type Slot } from "@/lib/config";
import type { Card } from "@/lib/game";
import type { BatLine, CardScore } from "@/lib/types";

export interface PracticeHitter { id: number; name: string; team: string; teamId: number; gamePk: number; label: string; key: string }

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const lastName = (n: string) => n.split(" ").slice(-1)[0];

export default function PracticeCard({ date, hitters, teams }: { date: string; hitters: PracticeHitter[]; teams: [number, string][] }) {
  const [slots, setSlots] = useState<Partial<Record<Slot, PracticeHitter>>>({});
  const [open, setOpen] = useState<Slot | null>(null);
  const [query, setQuery] = useState("");
  const [hl, setHl] = useState(0);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ score: CardScore; lines: BatLine[] } | null>(null);

  const used = new Set(Object.values(slots).map((h) => h!.id));
  const matches = useMemo(() => {
    const t = norm(query);
    if (!open || !t) return [];
    return hitters
      .filter((h) => !used.has(h.id) && (h.key.includes(t) || h.team.toLowerCase() === t))
      .sort((a, b) => lastName(a.key).localeCompare(lastName(b.key)) || a.key.localeCompare(b.key))
      .slice(0, 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, open, slots, hitters]);

  function choose(slot: Slot, h: PracticeHitter) {
    setOpen(null);
    setQuery("");
    setErr("");
    setSlots((s) => ({ ...s, [slot]: h }));
  }

  async function reveal() {
    setBusy(true);
    setErr("");
    try {
      const picks = Object.fromEntries(Object.entries(slots).map(([k, h]) => [k, h!.id]));
      const res = await fetch("/api/practice", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ date, picks }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setErr(data.error ?? "Could not score that card. Try again."); return; }
      setResult({ score: data.score, lines: data.lines });
      savePlayed(date, data.score.total);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErr("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const full = (["1B", "2B", "3B", "HR"] as const).every((k) => slots[k]);
  const anyHit = (["1B", "2B", "3B", "HR"] as const).some((k) => slots[k]);

  if (result) {
    const card: Card = {
      date,
      slots: Object.fromEntries(Object.entries(slots).map(([k, h]) => [k, { slot: k as Slot, playerId: h!.id, name: h!.name, team: h!.label, gamePk: h!.gamePk, pickedAt: "", locked: true }])),
      result: { ...result.score, fullCard: true }, // practice has no streak, so skip the streak note
    };
    return (
      <div className="stack">
        <ResultView card={card} lines={new Map(result.lines.map((l) => [l.id, l]))} />
        <div className="practice-actions">
          <button className="btn ghost" onClick={() => { setResult(null); setSlots({}); }}>Play this day again</button>
          <Link className="btn ghost" href="/practice/random">Random day</Link>
          <Link className="btn ghost" href="/practice">All days</Link>
        </div>
        <p className="note">Practice score. It doesn't count toward the leaderboards or your streak.</p>
        <section>
          <h2>Who actually did it</h2>
          <WhoDidIt lines={result.lines} teamAbbr={new Map(teams)} />
        </section>
      </div>
    );
  }

  return (
    <div className="grid">
      <section>
        <div className="panel diamond">
          <Diamond names={Object.fromEntries(Object.entries(slots).map(([k, h]) => [k, lastName(h!.name)]))} />
        </div>
        <p className="note">Every game that day is already over, so nothing locks. Pick your card, then reveal how it would have scored.</p>
      </section>
      <section>
        <div className="slots">
          {SLOTS.map((k) => {
            const h = slots[k];
            const info = SLOT_INFO[k];
            return (
              <div key={k} className={"slot" + (h ? " on" : "")}>
                <div className="top">
                  <span className="key lab">{k} <small>{info.name}</small></span>
                  <span className="hint">{info.hint}</span>
                </div>
                <div className="pick">
                  {h ? (
                    <>
                      <div className="chosen">
                        <span className="nm">{h.name}</span>
                        <span className="tm">{h.label}</span>
                      </div>
                      <button className="x" onClick={() => setSlots((s) => { const n = { ...s }; delete n[k]; return n; })} aria-label={`Clear ${k} pick`}>X</button>
                    </>
                  ) : (
                    <input
                      autoComplete="off"
                      placeholder="Search a hitter or team"
                      aria-label={`${info.name} pick`}
                      value={open === k ? query : ""}
                      onFocus={() => { setOpen(k); setQuery(""); }}
                      onChange={(e) => { setOpen(k); setQuery(e.target.value); setHl(0); }}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                          e.preventDefault();
                          if (matches.length) setHl((hl + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
                        } else if (e.key === "Enter" && matches[hl]) {
                          e.preventDefault();
                          choose(k, matches[hl]);
                        } else if (e.key === "Escape") setOpen(null);
                      }}
                      onBlur={() => setTimeout(() => setOpen((o) => (o === k ? null : o)), 150)}
                    />
                  )}
                </div>
                {open === k && query.trim() && !h && (
                  <div className="list" role="listbox">
                    {matches.length ? (
                      matches.map((m, i) => (
                        <button key={m.id} className={i === hl ? "hl" : ""} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(k, m)}>
                          <span>{m.name}</span>
                          <span className="tm">{m.label}</span>
                        </button>
                      ))
                    ) : (
                      <div className="none">No available hitter matches</div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="practice-actions">
          <button className="go" disabled={busy || !anyHit} onClick={reveal}>{busy ? "Scoring" : "Reveal results"}</button>
        </div>
        <p className="note" aria-live="polite">
          {err ? <span className="err">{err}</span> : full ? "Card set. Reveal when you're ready." : "Pick a hitter for 1B, 2B, 3B and HR. The Eye pick is optional."}
        </p>
      </section>
    </div>
  );
}
