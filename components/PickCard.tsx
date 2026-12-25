"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Diamond from "./Diamond";
import { SLOTS, SLOT_INFO, type Slot } from "@/lib/config";

export interface PickHitter { id: number; name: string; team: string; gamePk: number; label: string; key: string }
export interface PickGame { gamePk: number; start: string }
export interface SavedSlot { playerId: number; name: string; team: string; gamePk: number; pickedAt: string }

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const lastName = (n: string) => n.split(" ").slice(-1)[0];

export default function PickCard(props: {
  date: string;
  hitters: PickHitter[];
  games: PickGame[];
  initial: Partial<Record<Slot, SavedSlot>>;
  serverNow: string;
  firstPitch: string | null;
  firstPitchLabel: string;
  signedIn: boolean;
}) {
  const { hitters, games, signedIn } = props;
  const [slots, setSlots] = useState(props.initial);
  const [open, setOpen] = useState<Slot | null>(null);
  const [query, setQuery] = useState("");
  const [hl, setHl] = useState(0);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const offset = useRef(new Date(props.serverNow).getTime() - Date.now());
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30_000); return () => clearInterval(t); }, []);

  const clock = Date.now() + offset.current;
  const startOf = useMemo(() => new Map(games.map((g) => [g.gamePk, new Date(g.start).getTime()])), [games]);
  const started = (gamePk: number) => clock >= (startOf.get(gamePk) ?? 0);
  const byId = useMemo(() => new Map(hitters.map((h) => [h.id, h])), [hitters]);
  const used = new Set(Object.values(slots).map((s) => s!.playerId));

  const matches = useMemo(() => {
    const t = norm(query);
    if (!open || !t) return [];
    return hitters
      .filter((h) => !used.has(h.id) && !started(h.gamePk) && (h.key.includes(t) || h.team.toLowerCase() === t))
      .sort((a, b) => lastName(a.key).localeCompare(lastName(b.key)) || a.key.localeCompare(b.key))
      .slice(0, 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, open, slots, hitters]);

  async function send(changes: Partial<Record<Slot, number | null>>) {
    if (!signedIn) { window.location.href = "/login"; return; }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/picks", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ date: props.date, changes }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg({ text: data.error ?? "Could not save. Try again.", bad: true }); return; }
      const next: Partial<Record<Slot, SavedSlot>> = {};
      for (const [k, v] of Object.entries<any>(data.card.slots)) next[k as Slot] = v;
      setSlots(next);
      setMsg({ text: "Saved" });
    } catch {
      setMsg({ text: "Could not reach the server. Try again.", bad: true });
    } finally {
      setBusy(false);
    }
  }

  function choose(slot: Slot, id: number) {
    setOpen(null);
    setQuery("");
    send({ [slot]: id });
  }

  const full = (["1B", "2B", "3B", "HR"] as const).every((k) => slots[k]);
  const fp = props.firstPitch ? new Date(props.firstPitch).getTime() : 0;
  const earlyCount = Object.values(slots).filter((s) => fp && new Date(s!.pickedAt).getTime() < fp).length;
  const beforeFirstPitch = fp > clock;

  return (
    <div className="grid">
      <section>
        <div className="panel diamond">
          <Diamond names={Object.fromEntries(Object.entries(slots).map(([k, s]) => [k, lastName(s!.name)]))} />
        </div>
        <p className="note">
          {beforeFirstPitch
            ? `First pitch ${props.firstPitchLabel}. Picks saved before then earn +10 each.`
            : `Games are under way. You can still pick hitters whose games haven't started.`}
          {earlyCount > 0 && ` Early bonus so far: +${earlyCount * 10}.`}
        </p>
      </section>
      <section>
        <div className="slots">
          {SLOTS.map((k) => {
            const s = slots[k];
            const info = SLOT_INFO[k];
            const locked = s ? started(s.gamePk) : false;
            const h = s ? byId.get(s.playerId) : undefined;
            return (
              <div key={k} className={"slot" + (s ? " on" : "")}>
                <div className="top">
                  <span className="key lab">{k} <small>{info.name}</small></span>
                  <span className="hint">{info.hint}</span>
                </div>
                <div className="pick">
                  {s ? (
                    <>
                      <div className="chosen">
                        <span className="nm">{s.name}</span>
                        <span className="tm">{h?.label ?? s.team}</span>
                      </div>
                      {locked ? (
                        <span className="lock" aria-label="Locked, game started">LOCKED</span>
                      ) : (
                        <button className="x" disabled={busy} onClick={() => send({ [k]: null })} aria-label={`Clear ${k} pick`}>X</button>
                      )}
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
                          choose(k, matches[hl].id);
                        } else if (e.key === "Escape") setOpen(null);
                      }}
                      onBlur={() => setTimeout(() => setOpen((o) => (o === k ? null : o)), 150)}
                    />
                  )}
                </div>
                {open === k && query.trim() && !s && (
                  <div className="list" role="listbox">
                    {matches.length ? (
                      matches.map((m, i) => (
                        <button key={m.id} className={i === hl ? "hl" : ""} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(k, m.id)}>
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
        <p className="note" aria-live="polite">
          {msg ? <span className={msg.bad ? "err" : "ok"}>{msg.text}</span> : null}
          {!signedIn ? " Sign in to save picks." : full ? " Your card is set. Picks save as you go, and you can change any pick until its game starts." : " Pick a hitter for 1B, 2B, 3B and HR. Picks save as you go."}
        </p>
      </section>
    </div>
  );
}
