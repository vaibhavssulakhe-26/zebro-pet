"use client";

import { useSyncExternalStore } from "react";

// Tiny generated sound effects (WebAudio, no asset files). Muted until the player opts in.

let ctx: AudioContext | null = null;
let muted = true;
const listeners = new Set<() => void>();

export function isMuted() {
  return muted;
}

export function setMuted(m: boolean) {
  muted = m;
  if (!m) {
    ctx ??= new AudioContext();
    void ctx.resume();
    sfx("collect"); // confirmation blip
  }
  listeners.forEach((l) => l());
}

export function useMuted() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => muted,
    () => true,
  );
}

function tone(freq: number, to: number, dur: number, type: OscillatorType, vol = 0.12, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(to, 20), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export type Sfx = "feed" | "charge" | "collect" | "hit" | "pet" | "level";

export function sfx(name: Sfx) {
  if (muted || !ctx) return;
  switch (name) {
    case "feed":
      [0, 0.16, 0.32].forEach((d) => tone(260, 150, 0.1, "square", 0.08, d));
      break;
    case "charge":
      tone(180, 1400, 0.5, "sawtooth", 0.07);
      tone(90, 700, 0.5, "square", 0.04, 0.05);
      break;
    case "collect":
      tone(880, 1320, 0.12, "sine", 0.14);
      break;
    case "hit":
      tone(160, 50, 0.3, "sawtooth", 0.12);
      break;
    case "pet":
      tone(520, 560, 0.25, "sine", 0.1);
      tone(660, 700, 0.25, "sine", 0.08, 0.08);
      break;
    case "level":
      [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.18, "triangle", 0.12, i * 0.1));
      break;
  }
}
