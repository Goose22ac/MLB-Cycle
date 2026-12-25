// All game rules live here so they can be tuned in one place.

export const HIT_SLOTS = ["1B", "2B", "3B", "HR"] as const;
export const SLOTS = [...HIT_SLOTS, "BB"] as const;
export type HitSlot = (typeof HIT_SLOTS)[number];
export type Slot = (typeof SLOTS)[number];

export const SLOT_INFO: Record<Slot, { name: string; hint: string; optional?: boolean }> = {
  "1B": { name: "Single", hint: "Any hitter you think singles" },
  "2B": { name: "Double", hint: "Gap power" },
  "3B": { name: "Triple", hint: "Rare. Think speed" },
  HR: { name: "Home run", hint: "Who leaves the yard?" },
  BB: { name: "Eye", hint: "Optional: who draws a walk", optional: true },
};

export const POINTS = {
  exact: 100, // your player got that exact hit
  playerOtherHit: 40, // your player got a different hit
  teammateExact: 25, // a teammate got that hit
  teammateAnyHit: 10, // a teammate got some other hit
  none: 0,
  perfectCycle: 200, // all four hit slots exact
  earlyPerSlot: 10, // pick saved before the day's first pitch
  eyeWalk: 50, // Eye slot: your player walked
  eyeHit: 20, // Eye slot: your player reached on a hit
  eyeTeammateWalk: 10, // Eye slot: a teammate walked
};

// Streak: consecutive days with a full card (all four hit slots).
// Day 1 = 1.0x, each extra day adds 0.1x, capped at 1.5x.
export const STREAK = { stepPerDay: 0.1, max: 1.5 };

export function streakMultiplier(streak: number): number {
  if (streak <= 1) return 1;
  return Math.min(STREAK.max, Math.round((1 + (streak - 1) * STREAK.stepPerDay) * 100) / 100);
}

// Game days follow the US Eastern calendar, like MLB's official dates.
export const GAME_TZ = "America/New_York";

// How long a loaded slate is trusted before rosters and game times are re-read.
export const SLATE_TTL_MINUTES = 60;

// Which MLB games make up the daily slate. Set SLATE_MODE=spring to load spring
// training games (MLB game type S) and spring exhibitions (E, e.g. against
// national teams) for pre-season testing. Anything else, or unset, means the
// regular season and postseason, which is the default.
export type SlateMode = "regular" | "spring";

export const GAME_TYPES: Record<SlateMode, readonly string[]> = {
  regular: ["R", "F", "D", "L", "W"],
  spring: ["S", "E"],
};

export function slateMode(): SlateMode {
  return process.env.SLATE_MODE?.trim().toLowerCase() === "spring" ? "spring" : "regular";
}
