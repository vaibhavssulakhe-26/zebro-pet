// Gameplay tuning. Everything the demo might want to tweak lives here.

export const STAT_MAX = 100;
export const START_STATS = { hunger: 80, energy: 90, happiness: 70 };

// Points lost per real hour. hunger is "fullness": 100 = well fed.
export const DECAY_PER_HOUR = { hunger: 5, energy: 3.5, happiness: 4 };

// Set DECAY_SPEED=30 in env to watch the pet get grumpy in a couple of minutes.
export const DECAY_SPEED = Number(process.env.DECAY_SPEED) > 0 ? Number(process.env.DECAY_SPEED) : 1;

export type ActionType = "feed" | "charge" | "play";

export const ACTIONS: Record<
  ActionType,
  { hunger: number; energy: number; happiness: number; xp: number }
> = {
  feed: { hunger: 25, energy: 0, happiness: 3, xp: 8 },
  charge: { hunger: 0, energy: 30, happiness: 0, xp: 6 },
  play: { hunger: -8, energy: -15, happiness: 20, xp: 12 },
};

// Refuse an action when the stat is already above/below these.
export const LIMITS = {
  feedMaxHunger: 90,
  chargeMaxEnergy: 92,
  playMinEnergy: 20,
  playMinHunger: 12,
};

export const XP_PER_LEVEL = 40;

// level thresholds for the three visual forms
export const STAGES = [
  { stage: 1, name: "Baby Bot", minLevel: 1 },
  { stage: 2, name: "Teen Bot", minLevel: 5 },
  { stage: 3, name: "Legendary Bot", minLevel: 10 },
] as const;

export const MOOD_THRESHOLDS = { low: 30, high: 80 };

export const LEADERBOARD_SIZE = 20;
export const NAME_MAX = 16;

// Tap interactions
export const PET_TOUCH = { cooldownMs: 15_000, happiness: 3, xp: 1 };
export const FORAGE = { xp: 1, perWindow: 8, windowMs: 10 * 60_000 };

// Explore mode (the /play minigame). Scores are recomputed on the server from
// counts and capped, so a tampered client can't farm XP.
export const EXPLORE = {
  durationSec: 60,
  minElapsedSec: 50, // finishing sooner than this is rejected
  maxElapsedSec: 180,
  points: { firefly: 1, fruit: 3, hit: -2 },
  maxFireflies: 40,
  maxFruits: 20,
  maxScore: 80,
  happinessCap: 25,
  xpCap: 30,
  energyCost: 10,
  minEnergy: 15,
};
