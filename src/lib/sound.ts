"use client";

import { useSyncExternalStore } from "react";

// Generated sound, no audio files and no music. Nothing exists (not even the AudioContext) until the
// player turns sound on with a click. Ambient layers: wind, water trickle, bird chirps by day,
// crickets and the odd frog by night, small rustles. Effects: feed, charge, collect, footsteps, pet voice.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = true;
let volume = 0.6;
let night = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function isMuted() {
  return muted;
}
export function getVolume() {
  return volume;
}

export function setVolume(v: number) {
  volume = Math.min(1, Math.max(0, v));
  if (master) master.gain.value = volume;
  emit();
}

export function setMuted(m: boolean) {
  muted = m;
  if (!m) {
    ctx ??= new AudioContext();
    master ??= (() => {
      const g = ctx!.createGain();
      g.connect(ctx!.destination);
      return g;
    })();
    master.gain.value = volume;
    void ctx.resume();
    startAmbient();
    sfx("collect");
  } else {
    stopAmbient();
  }
  emit();
}

export function setAmbientNight(n: number) {
  night = n;
  if (nightGain && ctx) nightGain.gain.setTargetAtTime(n, ctx.currentTime, 2);
  if (dayGain && ctx) dayGain.gain.setTargetAtTime(1 - n, ctx.currentTime, 2);
}

let snap = 0;
export function useMuted() {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    () => muted,
    () => true,
  );
}
export function useVolume() {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    () => volume,
    () => 0.6,
  );
}
void snap;

/* ---------- building blocks ---------- */
function noiseBuffer(seconds = 2) {
  const c = ctx!;
  const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    last = (last + 0.02 * w) / 1.02; // brown-ish
    d[i] = last * 3.5;
  }
  return buf;
}

function tone(freq: number, to: number, dur: number, type: OscillatorType, vol = 0.12, delay = 0, dest?: AudioNode) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(to, 20), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(dest ?? master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function burst(freq: number, q: number, dur: number, vol: number, dest?: AudioNode) {
  if (!ctx || !master) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.4);
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  src.connect(f).connect(g).connect(dest ?? master);
  src.start();
  src.stop(ctx.currentTime + dur + 0.05);
}

/* ---------- ambient ---------- */
let ambientNodes: AudioNode[] = [];
let dayGain: GainNode | null = null;
let nightGain: GainNode | null = null;
let timers: ReturnType<typeof setTimeout>[] = [];
let running = false;

function loopNoise(freq: number, q: number, type: BiquadFilterType, vol: number, lfoHz: number, lfoDepth: number, dest: AudioNode) {
  const c = ctx!;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(3);
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.value = vol;
  const lfo = c.createOscillator();
  lfo.frequency.value = lfoHz;
  const lg = c.createGain();
  lg.gain.value = lfoDepth;
  lfo.connect(lg).connect(g.gain);
  src.connect(f).connect(g).connect(dest);
  src.start();
  lfo.start();
  ambientNodes.push(src, lfo);
}

function schedule(fn: () => void, min: number, max: number) {
  const run = () => {
    if (!running) return;
    fn();
    timers.push(setTimeout(run, (min + Math.random() * (max - min)) * 1000));
  };
  timers.push(setTimeout(run, (min + Math.random() * (max - min)) * 1000));
}

function startAmbient() {
  if (running || !ctx || !master) return;
  running = true;
  const c = ctx;
  dayGain = c.createGain();
  nightGain = c.createGain();
  dayGain.gain.value = 1 - night;
  nightGain.gain.value = night;
  const amb = c.createGain();
  amb.gain.value = 0.5;
  dayGain.connect(amb);
  nightGain.connect(amb);
  amb.connect(master);
  ambientNodes.push(amb, dayGain, nightGain);

  // wind and water run all the time
  loopNoise(500, 0.6, "lowpass", 0.05, 0.12, 0.03, amb);
  loopNoise(2600, 2.5, "bandpass", 0.018, 3.1, 0.01, amb); // trickle

  // crickets: a high pulsing tone that only exists at night
  const cr = c.createOscillator();
  cr.type = "sine";
  cr.frequency.value = 4300;
  const crGain = c.createGain();
  crGain.gain.value = 0;
  const pulse = c.createOscillator();
  pulse.type = "square";
  pulse.frequency.value = 17;
  const pg = c.createGain();
  pg.gain.value = 0.006;
  pulse.connect(pg).connect(crGain.gain);
  cr.connect(crGain).connect(nightGain);
  cr.start();
  pulse.start();
  ambientNodes.push(cr, pulse, crGain);

  // birds (day)
  schedule(() => {
    if (night > 0.6) return;
    const base = 2200 + Math.random() * 1800;
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      tone(base, base * (1.2 + Math.random() * 0.5), 0.09 + Math.random() * 0.05, "sine", 0.05 * (1 - night), i * 0.13, dayGain!);
    }
  }, 1.5, 5);
  // frog by the pond, mostly at night
  schedule(() => {
    if (Math.random() > 0.25 + night * 0.6) return;
    tone(190, 120, 0.16, "sawtooth", 0.035, 0, amb);
    tone(210, 130, 0.14, "sawtooth", 0.03, 0.2, amb);
  }, 5, 12);
  // small-animal rustle
  schedule(() => burst(3200, 1.2, 0.35, 0.03, amb), 8, 20);
}

function stopAmbient() {
  running = false;
  timers.forEach(clearTimeout);
  timers = [];
  ambientNodes.forEach((n) => {
    try {
      (n as AudioScheduledSourceNode).stop?.();
    } catch {}
    try {
      n.disconnect();
    } catch {}
  });
  ambientNodes = [];
  dayGain = nightGain = null;
}

/* ---------- effects ---------- */
export type Sfx = "feed" | "charge" | "collect" | "hit" | "pet" | "level" | "step" | "voice" | "crack" | "hatch";

export function sfx(name: Sfx) {
  if (muted || !ctx || !master) return;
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
    case "crack":
      burst(1800, 2, 0.05, 0.12);
      tone(140, 70, 0.1, "square", 0.05);
      break;
    case "hatch":
      // glassy shimmer, then a rising chime
      [880, 1175, 1568, 2093].forEach((f, i) => tone(f, f * 1.01, 0.5, "sine", 0.07, i * 0.09));
      tone(120, 60, 0.6, "sine", 0.1);
      burst(5000, 1, 0.5, 0.05);
      break;
    case "step":
      burst(260 + Math.random() * 120, 0.8, 0.07, 0.1); // soft tick on stone
      break;
    case "voice": {
      const f = 520 + Math.random() * 220;
      tone(f, f * 1.25, 0.07, "triangle", 0.06);
      tone(f * 1.25, f, 0.09, "triangle", 0.05, 0.08);
      break;
    }
  }
}
