import type { Slot } from "./config";

export type GameState = "scheduled" | "live" | "final" | "postponed";

export interface Game {
  gamePk: number;
  start: string; // ISO UTC
  state: GameState;
  detailed: string;
  away: TeamRef;
  home: TeamRef;
  gameType?: string; // MLB game type: R regular season, S spring training, E exhibition, ...
  tie?: boolean; // spring and exhibition games can end tied
}

export interface TeamRef {
  id: number;
  abbr: string;
  nonMlb?: boolean; // e.g. a national team or college in a spring exhibition: no MLB roster to pick from
}

export interface Hitter {
  id: number;
  name: string;
  teamId: number;
  team: string;
  pos: string;
  gamePk: number; // the player's first game of the day (picks lock at its start)
}

export interface Slate {
  date: string; // YYYY-MM-DD
  games: Game[];
  hitters: Hitter[];
  firstPitch: string | null;
  loadedAt: string;
}

export interface BatLine {
  id: number;
  name: string;
  teamId: number;
  pa: number;
  h: number;
  d: number;
  t: number;
  hr: number;
  bb: number;
}

export type Picks = Partial<Record<Slot, number>>;

export interface SlotResult {
  slot: Slot;
  playerId: number;
  pts: number;
  why: string;
  early: boolean;
}

export interface CardScore {
  slots: SlotResult[];
  base: number;
  early: number;
  perfect: boolean;
  perfectBonus: number;
  subtotal: number;
  streak: number;
  multiplier: number;
  total: number;
}
