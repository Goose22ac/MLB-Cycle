import type { Metadata } from "next";
import Link from "next/link";
import { POINTS, SLOT_INFO, STREAK, streakMultiplier } from "@/lib/config";

export const metadata: Metadata = {
  title: "How to play · MLB Cycle",
  description: "Pick a hitter for the single, double, triple and home run, then score points from that day's real box scores.",
};

const maxDay = Math.round((STREAK.max - 1) / STREAK.stepPerDay) + 1;

export default function HowToPlay() {
  return (
    <div className="stack">
      <header className="page">
        <div>
          <h1>How to <span>play</span></h1>
          <div className="sub">One card a day. Real games decide the points.</div>
        </div>
      </header>

      <section className="panel rules">
        <h2>The idea</h2>
        <p>
          Every day with MLB games, you fill out a card. For each kind of hit, pick one hitter from that day's games who
          you think will get it. After the last game ends, your card is scored from the real box scores.
        </p>
      </section>

      <section className="panel rules">
        <h2>Your card</h2>
        <p><b>{SLOT_INFO["1B"].name}, {SLOT_INFO["2B"].name}, {SLOT_INFO["3B"].name}, {SLOT_INFO.HR.name}:</b> pick a hitter for each one. These four make a full card.</p>
        <p><b>{SLOT_INFO.BB.name} (optional):</b> pick a hitter you think will draw a walk.</p>
        <p>You can use each player only once on a card. You need an account to save picks, but anyone can look at the day's games.</p>
      </section>

      <section className="panel rules">
        <h2>When picks lock</h2>
        <p>You can change any pick until that player's game starts. Then that one pick is locked, and the rest stay open until their own games start.</p>
        <p>Game days follow the US Eastern calendar, the same way MLB dates its games.</p>
      </section>

      <section className="panel rules">
        <h2>How points work</h2>
        <p>For each hit pick, you get the best one of these that happened:</p>
        <p><b>{POINTS.exact}</b> your player got that exact hit.</p>
        <p><b>{POINTS.playerOtherHit}</b> your player got a different hit. Say your triple pick doubled instead.</p>
        <p><b>{POINTS.teammateExact}</b> your player didn't get a hit, but a teammate got the hit you picked.</p>
        <p><b>{POINTS.teammateAnyHit}</b> your player didn't get a hit, but a teammate got some other hit.</p>
        <p><b>0</b> nobody on that team got a hit, or the game was postponed.</p>
        <p>For the {SLOT_INFO.BB.name} pick: <b>{POINTS.eyeWalk}</b> if your player walked, <b>{POINTS.eyeHit}</b> if your player reached on a hit instead, <b>{POINTS.eyeTeammateWalk}</b> if only a teammate walked.</p>
      </section>

      <section className="panel rules">
        <h2>Bonuses</h2>
        <p><b>Perfect Cycle, +{POINTS.perfectCycle}:</b> all four hit picks are exact.</p>
        <p><b>Early picks, +{POINTS.earlyPerSlot} each:</b> every pick saved before the day's first pitch, {SLOT_INFO.BB.name} pick included. If you change a pick after first pitch, that pick loses its +{POINTS.earlyPerSlot}.</p>
      </section>

      <section className="panel rules">
        <h2>Streaks</h2>
        <p>
          Play a full card on back-to-back game days and your whole day's score, bonuses included, gets multiplied.
          Day 1 is 1x, day 2 is {streakMultiplier(2)}x, day 3 is {streakMultiplier(3)}x, and it tops out at {STREAK.max}x from day {maxDay} on.
        </p>
        <p>Miss a game day, or leave a hit pick empty, and the streak starts over. Days with no MLB games don't count against you.</p>
      </section>

      <section className="panel rules">
        <h2>Scores and leaderboards</h2>
        <p>Scores post once every game that day is final. If a team plays a doubleheader, both games count.</p>
        <p>The <Link href="/leaderboard">leaderboard</Link> shows each day's scores and an all-time total that adds up every day you've played.</p>
      </section>
    </div>
  );
}
