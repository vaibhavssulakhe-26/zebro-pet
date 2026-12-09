import { Timestamp } from "firebase-admin/firestore";
import { db } from "./firebase-admin";
import { HttpError } from "./api-helpers";
import { ActionType, EXPLORE, FORAGE, NAME_MAX, PET_TOUCH, START_STATS, XP_PER_LEVEL } from "./pet-config";
import { DEFAULT_LOOK, Look, PERSONALITIES, SpeciesId, parseLook, parseSpecies } from "./customize";
import {
  clamp as clampStat,
  ageLabel,
  applyDecay,
  levelFromXp,
  moodFor,
  runAction,
  stageFromLevel,
  Stats,
} from "./pet-engine";

export interface PetDoc extends Stats {
  petName: string;
  experience: number;
  level: number;
  personality: string;
  species?: string;
  bodyColor?: string;
  eyeColor?: string;
  accessory?: string;
  lastPetAt?: number;
  forageWindowAt?: number;
  forageCount?: number;
  exploreStartedAt?: number;
  lastUpdatedAt: Timestamp;
  createdAt: Timestamp;
}

export interface ActivityView {
  id: string;
  actionType: string;
  createdAt: number;
}

const petRef = (uid: string) => db().collection("pets").doc(uid);

export function toView(pet: PetDoc, now: number, activities: ActivityView[] = []) {
  const level = levelFromXp(pet.experience);
  const stage = stageFromLevel(level);
  return {
    petName: pet.petName,
    hunger: Math.round(pet.hunger),
    energy: Math.round(pet.energy),
    happiness: Math.round(pet.happiness),
    experience: pet.experience,
    level,
    xpIntoLevel: pet.experience % XP_PER_LEVEL,
    xpPerLevel: XP_PER_LEVEL,
    stage: stage.stage,
    stageName: stage.name,
    mood: moodFor(pet),
    personality: pet.personality,
    species: "panda" as SpeciesId, // every pet is a robot panda now
    bodyColor: (pet.bodyColor ?? DEFAULT_LOOK.bodyColor) as Look["bodyColor"],
    eyeColor: (pet.eyeColor ?? DEFAULT_LOOK.eyeColor) as Look["eyeColor"],
    accessory: (pet.accessory ?? DEFAULT_LOOK.accessory) as Look["accessory"],
    age: ageLabel(pet.createdAt.toMillis(), now),
    createdAt: pet.createdAt.toMillis(),
    lastInteractionAt: activities[0]?.createdAt ?? null,
    activities,
  };
}

export async function recentActivities(uid: string, n = 10): Promise<ActivityView[]> {
  const snap = await petRef(uid)
    .collection("activities")
    .orderBy("createdAt", "desc")
    .limit(n)
    .get();
  return snap.docs.map((d) => ({
    id: d.id,
    actionType: d.get("actionType"),
    createdAt: (d.get("createdAt") as Timestamp).toMillis(),
  }));
}

// Reads the pet, applies decay for the time since lastUpdatedAt, and saves it back.
export async function getDecayedPet(uid: string): Promise<{ pet: PetDoc; now: number } | null> {
  const ref = petRef(uid);
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const pet = snap.data() as PetDoc;
    const now = Date.now();
    const stats = applyDecay(pet, pet.lastUpdatedAt.toMillis(), now);
    const updated = { ...pet, ...stats, lastUpdatedAt: Timestamp.fromMillis(now) };
    tx.update(ref, { ...stats, lastUpdatedAt: updated.lastUpdatedAt });
    return { pet: updated, now };
  });
}

export async function hatchPet(uid: string, rawName: string, rawLook: unknown, rawPersonality: unknown, rawSpecies: unknown) {
  const species = parseSpecies(rawSpecies ?? "panda");
  if (!species) throw new HttpError(400, "Choose a Panda");
  const look = parseLook(rawLook as Partial<Look>);
  if (!look) throw new HttpError(400, "Pick a valid color and accessory");
  const personality = PERSONALITIES.find((p) => p === rawPersonality);
  if (!personality) throw new HttpError(400, "Pick a personality");
  const petName = rawName.trim().replace(/\s+/g, " ");
  if (petName.length < 2 || petName.length > NAME_MAX) {
    throw new HttpError(400, `Name must be 2-${NAME_MAX} characters`);
  }
  if (!/^[\p{L}\p{N} _'-]+$/u.test(petName)) {
    throw new HttpError(400, "Name has characters we can't use");
  }
  const ref = petRef(uid);
  const now = Timestamp.now();
  await db().runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) throw new HttpError(409, "You already have a pet");
    tx.set(ref, {
      petName,
      ...START_STATS,
      experience: 0,
      level: 1,
      personality,
      species,
      ...look,
      lastUpdatedAt: now,
      createdAt: now,
    });
  });
}

export async function customizePet(uid: string, rawLook: unknown) {
  const look = parseLook(rawLook as Partial<Look>);
  if (!look) throw new HttpError(400, "Pick a valid color and accessory");
  const ref = petRef(uid);
  if (!(await ref.get()).exists) throw new HttpError(404, "No pet yet");
  await ref.update({ ...look });
}

export async function careAction(uid: string, action: ActionType) {
  const ref = petRef(uid);
  const out = await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpError(404, "No pet yet");
    const pet = snap.data() as PetDoc;
    const now = Date.now();
    const decayed = applyDecay(pet, pet.lastUpdatedAt.toMillis(), now);
    const stamp = Timestamp.fromMillis(now);

    const result = runAction(action, decayed);
    if (!result.ok) {
      // still persist the decay we just computed
      tx.update(ref, { ...decayed, lastUpdatedAt: stamp });
      return { ok: false as const, message: result.message, pet: { ...pet, ...decayed, lastUpdatedAt: stamp }, now };
    }

    const experience = pet.experience + result.xpGained;
    const level = levelFromXp(experience);
    tx.update(ref, { ...result.stats, experience, level, lastUpdatedAt: stamp });
    tx.set(ref.collection("activities").doc(), {
      actionType: action,
      createdAt: stamp,
    });
    return {
      ok: true as const,
      message: result.message,
      xpGained: result.xpGained,
      leveledUp: level > pet.level,
      pet: { ...pet, ...result.stats, experience, level, lastUpdatedAt: stamp },
      now,
    };
  });
  const activities = await recentActivities(uid);
  return { ...out, view: toView(out.pet, out.now, activities) };
}

// Petting and picking flowers. Cooldowns and caps are enforced here, not in the browser.
export async function touchPet(uid: string, kind: "pet" | "flower") {
  const ref = petRef(uid);
  const out = await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpError(404, "No pet yet");
    const pet = snap.data() as PetDoc;
    const now = Date.now();
    const stamp = Timestamp.fromMillis(now);
    const decayed = applyDecay(pet, pet.lastUpdatedAt.toMillis(), now);
    const base = { ...pet, ...decayed, lastUpdatedAt: stamp };

    if (kind === "pet") {
      if (now - (pet.lastPetAt ?? 0) < PET_TOUCH.cooldownMs) {
        tx.update(ref, { ...decayed, lastUpdatedAt: stamp });
        return { ok: false, message: "Aww, give me a second to enjoy that.", xpGained: 0, leveledUp: false, pet: base, now };
      }
      const experience = pet.experience + PET_TOUCH.xp;
      const happiness = Math.min(100, decayed.happiness + PET_TOUCH.happiness);
      const level = levelFromXp(experience);
      tx.update(ref, { ...decayed, happiness, experience, level, lastPetAt: now, lastUpdatedAt: stamp });
      tx.set(ref.collection("activities").doc(), { actionType: "pet", createdAt: stamp });
      return {
        ok: true,
        message: "Purrrr... that feels nice!",
        xpGained: PET_TOUCH.xp,
        leveledUp: level > pet.level,
        pet: { ...base, happiness, experience, level, lastPetAt: now },
        now,
      };
    }

    const fresh = now - (pet.forageWindowAt ?? 0) < FORAGE.windowMs;
    const count = fresh ? (pet.forageCount ?? 0) : 0;
    const windowAt = fresh ? pet.forageWindowAt! : now;
    if (count >= FORAGE.perWindow) {
      tx.update(ref, { ...decayed, lastUpdatedAt: stamp });
      return { ok: false, message: "No more glowing flowers for now. They regrow soon.", xpGained: 0, leveledUp: false, pet: base, now };
    }
    const experience = pet.experience + FORAGE.xp;
    const level = levelFromXp(experience);
    tx.update(ref, { ...decayed, experience, level, forageCount: count + 1, forageWindowAt: windowAt, lastUpdatedAt: stamp });
    return {
      ok: true,
      message: "A glowing flower! Tiny bit of XP.",
      xpGained: FORAGE.xp,
      leveledUp: level > pet.level,
      pet: { ...base, experience, level },
      now,
    };
  });
  const activities = await recentActivities(uid);
  return { ok: out.ok, message: out.message, xpGained: out.xpGained, leveledUp: out.leveledUp, pet: toView(out.pet as PetDoc, out.now, activities) };
}

export async function countActions(uid: string) {
  const col = petRef(uid).collection("activities");
  const [total, feed, charge, play] = await Promise.all([
    col.count().get(),
    col.where("actionType", "==", "feed").count().get(),
    col.where("actionType", "==", "charge").count().get(),
    col.where("actionType", "==", "play").count().get(),
  ]);
  return {
    total: total.data().count,
    feed: feed.data().count,
    charge: charge.data().count,
    play: play.data().count,
  };
}

export async function startExplore(uid: string) {
  const ref = petRef(uid);
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpError(404, "No pet yet");
    const pet = snap.data() as PetDoc;
    const now = Date.now();
    const stats = applyDecay(pet, pet.lastUpdatedAt.toMillis(), now);
    if (stats.energy < EXPLORE.minEnergy) {
      tx.update(ref, { ...stats, lastUpdatedAt: Timestamp.fromMillis(now) });
      throw new HttpError(409, "Too tired to explore. Charge your pet first.");
    }
    tx.update(ref, { ...stats, exploreStartedAt: now, lastUpdatedAt: Timestamp.fromMillis(now) });
    return { startedAt: now, durationSec: EXPLORE.durationSec };
  });
}

export async function finishExplore(uid: string, raw: { fireflies?: unknown; fruits?: unknown; hits?: unknown }) {
  const num = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
  const fireflies = num(raw.fireflies, EXPLORE.maxFireflies);
  const fruits = num(raw.fruits, EXPLORE.maxFruits);
  const hits = num(raw.hits, 30);

  const ref = petRef(uid);
  const out = await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpError(404, "No pet yet");
    const pet = snap.data() as PetDoc;
    const now = Date.now();
    const started = pet.exploreStartedAt ?? 0;
    const elapsed = (now - started) / 1000;
    if (!started) throw new HttpError(400, "No explore run in progress");
    if (elapsed < EXPLORE.minElapsedSec || elapsed > EXPLORE.maxElapsedSec) {
      tx.update(ref, { exploreStartedAt: 0 });
      throw new HttpError(400, "That run didn't check out, no reward this time.");
    }

    const score = Math.min(
      EXPLORE.maxScore,
      Math.max(0, fireflies * EXPLORE.points.firefly + fruits * EXPLORE.points.fruit + hits * EXPLORE.points.hit),
    );
    const decayed = applyDecay(pet, pet.lastUpdatedAt.toMillis(), now);
    const happinessGain = Math.min(EXPLORE.happinessCap, Math.round(score / 3));
    const xpGain = Math.min(EXPLORE.xpCap, Math.round(score / 2));
    const stats = {
      hunger: Math.round(clampStat(decayed.hunger - 6) * 100) / 100,
      energy: Math.round(clampStat(decayed.energy - EXPLORE.energyCost) * 100) / 100,
      happiness: Math.round(clampStat(decayed.happiness + happinessGain) * 100) / 100,
    };
    const experience = pet.experience + xpGain;
    const level = levelFromXp(experience);
    const stamp = Timestamp.fromMillis(now);
    tx.update(ref, { ...stats, experience, level, exploreStartedAt: 0, lastUpdatedAt: stamp });
    tx.set(ref.collection("activities").doc(), { actionType: "play", createdAt: stamp });
    return {
      score,
      happinessGain,
      xpGain,
      leveledUp: level > pet.level,
      pet: { ...pet, ...stats, experience, level, lastUpdatedAt: stamp },
      now,
    };
  });
  const activities = await recentActivities(uid);
  return { ...out, pet: toView(out.pet as PetDoc, out.now, activities) };
}
