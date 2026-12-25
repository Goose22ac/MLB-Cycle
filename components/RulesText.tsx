import { POINTS, STREAK } from "@/lib/config";

export default function RulesText() {
  return (
    <div className="rules">
      <p><b>How to play:</b> pick one hitter from today's games for each hit type. You can use a player once. Points come from what really happens.</p>
      <p><b>Hit slots:</b> exact player and hit {POINTS.exact} · your player got a different hit {POINTS.playerOtherHit} · a teammate got that hit {POINTS.teammateExact} · a teammate got any hit {POINTS.teammateAnyHit} · else 0.</p>
      <p><b>Eye slot (optional):</b> your player walked {POINTS.eyeWalk} · reached on a hit {POINTS.eyeHit} · a teammate walked {POINTS.eyeTeammateWalk}.</p>
      <p><b>Bonuses:</b> Perfect Cycle (all four hit slots exact) +{POINTS.perfectCycle}. Each pick saved before the day's first pitch +{POINTS.earlyPerSlot}.</p>
      <p><b>Streak:</b> play a full card on consecutive game days and your day's score is multiplied, +{STREAK.stepPerDay}x a day up to {STREAK.max}x.</p>
      <p><b>Locks:</b> you can change a pick until that player's game starts. Scores post once the last game of the day is final.</p>
    </div>
  );
}
