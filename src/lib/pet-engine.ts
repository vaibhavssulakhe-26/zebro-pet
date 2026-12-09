import {
  ACTIONS,
  ActionType,
  DECAY_PER_HOUR,
  DECAY_SPEED,
  LIMITS,
  MOOD_THRESHOLDS,
  STAGES,
  STAT_MAX,
  XP_PER_LEVEL,
} from "./pet-config";

export type Mood = "hungry" | "tired" | "lonely" | "neutral" | "happy" | "ecstatic";

export interface Stats {
  hunger: number;
  energy: number;
  happiness: number;
}

const HOUR = 3_600_000;

export const clamp = (n: number) => Math.min(STAT_MAX, Math.max(0, n));
const round = (n: number) => Math.round(n * 100) / 100;

export function applyDecay(stats: Stats, lastUpdatedMs: number, nowMs: number): Stats {
  const hours = Math.max(0, nowMs - lastUpdatedMs) / HOUR;
  const d = hours * DECAY_SPEED;
  return {
    hunger: round(clamp(stats.hunger - DECAY_PER_HOUR.hunger * d)),
    energy: round(clamp(stats.energy - DECAY_PER_HOUR.energy * d)),
    happiness: round(clamp(stats.happiness - DECAY_PER_HOUR.happiness * d)),
  };
}

export function levelFromXp(xp: number) {
  return 1 + Math.floor(xp / XP_PER_LEVEL);
}

export function stageFromLevel(level: number) {
  let current: (typeof STAGES)[number] = STAGES[0];
  for (const s of STAGES) if (level >= s.minLevel) current = s;
  return current;
}

export function moodFor({ hunger, energy, happiness }: Stats): Mood {
  const { low, high } = MOOD_THRESHOLDS;
  // worst need wins
  const needs: [Mood, number][] = [
    ["hungry", hunger],
    ["tired", energy],
    ["lonely", happiness],
  ];
  const [worstMood, worstVal] = needs.reduce((a, b) => (b[1] < a[1] ? b : a));
  if (worstVal < low) return worstMood;
  if (hunger > high && energy > high && happiness > high) return "ecstatic";
  if (happiness >= 60 && hunger >= 40 && energy >= 40) return "happy";
  return "neutral";
}

export type ActionResult =
  | { ok: true; stats: Stats; xpGained: number; message: string }
  | { ok: false; message: string };

export function runAction(action: ActionType, stats: Stats): ActionResult {
  const fx = ACTIONS[action];

  if (action === "feed" && stats.hunger >= LIMITS.feedMaxHunger) {
    return { ok: false, message: "Too full! Let me digest for a bit." };
  }
  if (action === "charge" && stats.energy >= LIMITS.chargeMaxEnergy) {
    return { ok: false, message: "My battery is already topped up." };
  }
  if (action === "play") {
    if (stats.energy < LIMITS.playMinEnergy) {
      return { ok: false, message: "Too tired to play... can I charge first?" };
    }
    if (stats.hunger < LIMITS.playMinHunger) {
      return { ok: false, message: "My tummy is rumbling too loud to play." };
    }
  }

  const next: Stats = {
    hunger: round(clamp(stats.hunger + fx.hunger)),
    energy: round(clamp(stats.energy + fx.energy)),
    happiness: round(clamp(stats.happiness + fx.happiness)),
  };
  const messages: Record<ActionType, string> = {
    feed: "Nom nom nom. Tasty bytes!",
    charge: "Bzzzt... fully recharged!",
    play: "That was fun! Again?",
  };
  return { ok: true, stats: next, xpGained: fx.xp, message: messages[action] };
}

export function ageLabel(createdMs: number, nowMs: number) {
  const mins = Math.floor((nowMs - createdMs) / 60_000);
  if (mins < 60) return `${Math.max(mins, 0)}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}
