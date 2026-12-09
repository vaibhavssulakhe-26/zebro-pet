import * as THREE from "three";
import type { Mood } from "./types";

export type Posture = "stand" | "sit" | "sleep";
export type OneShot = "jump" | "happy" | "eat" | "charge" | "play" | "wave" | "sniff" | "stretch" | "yawn";
export type VoicePhase = "idle" | "listening" | "thinking" | "speaking";

// Everything the rig needs to pose a pet. Owned by whoever drives the pet
// (the navigation brain on the dashboard, the player input in /play) and
// mutated in place; the rig reads it every frame, so nothing here is React state.
export interface CreatureState {
  pos: THREE.Vector3;
  heading: number; // radians around Y, 0 faces +Z
  speed: number; // metres per second along the heading
  posture: Posture;
  shot: { type: OneShot; id: number } | null;
  look: THREE.Vector3 | null; // world point to look at (cursor, user, ...)
  noticed: boolean; // cursor is close
  voice: VoicePhase;
  mouth: number; // 0..1 jaw opening while speaking
  mood: Mood;
  glow: number; // 0..1 pet light level
  bodyTurnWanted: number; // out: leftover head yaw the body should help with
}

export function createCreatureState(): CreatureState {
  return {
    pos: new THREE.Vector3(),
    heading: 0,
    speed: 0,
    posture: "stand",
    shot: null,
    look: null,
    noticed: false,
    voice: "idle",
    mouth: 0,
    mood: "happy",
    glow: 1,
    bodyTurnWanted: 0,
  };
}
