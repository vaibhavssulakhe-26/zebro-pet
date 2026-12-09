// Look and personality options. Shared by the API (validation) and the UI (pickers).

export const BODY_COLORS = [
  { id: "midnight", label: "Midnight", hex: "#2f3f9a" },
  { id: "orchid", label: "Orchid", hex: "#8b3fd1" },
  { id: "lagoon", label: "Lagoon", hex: "#12809b" },
  { id: "moss", label: "Moss", hex: "#2f8f5b" },
  { id: "ember", label: "Ember", hex: "#c2501f" },
  { id: "rose", label: "Rose", hex: "#c23a78" },
] as const;

export const EYE_COLORS = [
  { id: "cyan", label: "Cyan", hex: "#22D3EE" },
  { id: "lime", label: "Lime", hex: "#A3E635" },
  { id: "amber", label: "Amber", hex: "#FBBF24" },
  { id: "pink", label: "Pink", hex: "#F472B6" },
  { id: "violet", label: "Violet", hex: "#A78BFA" },
  { id: "ice", label: "Ice", hex: "#E0F2FE" },
] as const;

export const ACCESSORIES = [
  { id: "none", label: "None" },
  { id: "scarf", label: "Scarf" },
  { id: "goggles", label: "Goggles" },
  { id: "antenna", label: "Coil antenna" },
  { id: "headphones", label: "Headphones" },
] as const;

export const SPECIES = [
  { id: "panther", label: "Panther", art: "/images/pet-panther.png", blurb: "Brave and sharp. Glowing antlers, sleek armor." },
  { id: "panda", label: "Panda", art: "/images/pet-panda.png", blurb: "Gentle and curious. Bamboo-leaf circuits." },
] as const;

export type SpeciesId = (typeof SPECIES)[number]["id"];

export const speciesArt = (id: string | null | undefined) => SPECIES.find((s) => s.id === id)?.art ?? null;
export const parseSpecies = (v: unknown): SpeciesId | null => SPECIES.find((s) => s.id === v)?.id ?? null;

export const PERSONALITIES = ["curious", "calm", "playful", "dramatic", "quiet"] as const;

export type BodyColorId = (typeof BODY_COLORS)[number]["id"];
export type EyeColorId = (typeof EYE_COLORS)[number]["id"];
export type AccessoryId = (typeof ACCESSORIES)[number]["id"];

export interface Look {
  bodyColor: BodyColorId;
  eyeColor: EyeColorId;
  accessory: AccessoryId;
}

export const DEFAULT_LOOK: Look = { bodyColor: "midnight", eyeColor: "cyan", accessory: "none" };

export const bodyHex = (id: string) => (BODY_COLORS.find((c) => c.id === id) ?? BODY_COLORS[0]).hex;
export const eyeHex = (id: string) => (EYE_COLORS.find((c) => c.id === id) ?? EYE_COLORS[0]).hex;

const inList = (list: readonly { id: string }[], v: unknown) => list.some((i) => i.id === v);

// Returns a clean Look when every field is allowed, otherwise null.
export function parseLook(input: Partial<Record<keyof Look, unknown>> | null | undefined): Look | null {
  if (!input) return null;
  if (!inList(BODY_COLORS, input.bodyColor)) return null;
  if (!inList(EYE_COLORS, input.eyeColor)) return null;
  if (!inList(ACCESSORIES, input.accessory)) return null;
  return input as Look;
}

// 0..1 brightness of the pet's own light: dims when hunger or energy is low,
// brightens with happiness. Used as the main light source in the night scene.
export function glowLevel(hunger: number, energy: number, happiness: number) {
  const need = Math.min(1, Math.min(hunger, energy) / 50);
  return 0.15 + 0.85 * need * (0.55 + 0.45 * (happiness / 100));
}
