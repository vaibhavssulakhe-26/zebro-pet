import type { AccessoryId, BodyColorId, EyeColorId, SpeciesId } from "./customize";

export type Mood = "hungry" | "tired" | "lonely" | "neutral" | "happy" | "ecstatic";

export interface Activity {
  id: string;
  actionType: "feed" | "charge" | "play" | "pet";
  createdAt: number;
}

export interface Pet {
  petName: string;
  hunger: number;
  energy: number;
  happiness: number;
  experience: number;
  level: number;
  xpIntoLevel: number;
  xpPerLevel: number;
  stage: 1 | 2 | 3;
  stageName: string;
  mood: Mood;
  personality: string;
  species: SpeciesId | null;
  bodyColor: BodyColorId;
  eyeColor: EyeColorId;
  accessory: AccessoryId;
  age: string;
  createdAt: number;
  lastInteractionAt: number | null;
  activities: Activity[];
}

export interface ActionResponse {
  ok: boolean;
  message: string;
  xpGained: number;
  leveledUp: boolean;
  pet: Pet;
}
