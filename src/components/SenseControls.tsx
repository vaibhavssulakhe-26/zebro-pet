"use client";

import { useEffect, useRef, useState } from "react";

// Shake-to-play and speak-to-wake. Everything here stays in the browser;
// the shake only triggers the same play action as the button.

const SHAKE_THRESHOLD = 22; // m/s^2 of acceleration change
const SHAKE_COOLDOWN_MS = 2500;
const VOICE_LEVEL = 0.12; // 0..1 rms
const VOICE_HOLD_MS = 250;

interface Props {
  onShake: () => void;
  onVoice: () => void;
}

type MotionCtor = typeof DeviceMotionEvent & { requestPermission?: () => Promise<"granted" | "denied"> };

export default function SenseControls({ onShake, onVoice }: Props) {
  const [shakeOn, setShakeOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [note, setNote] = useState("");
  const shakeCb = useRef(onShake);
  const voiceCb = useRef(onVoice);
  shakeCb.current = onShake;
  voiceCb.current = onVoice;

  useEffect(() => {
    if (!shakeOn) return;
    let last = { x: 0, y: 0, z: 0 };
    let lastFire = 0;
    const handler = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      const delta = Math.abs(a.x - last.x) + Math.abs(a.y - last.y) + Math.abs(a.z - last.z);
      last = { x: a.x, y: a.y, z: a.z };
      const now = Date.now();
      if (delta > SHAKE_THRESHOLD && now - lastFire > SHAKE_COOLDOWN_MS) {
        lastFire = now;
        shakeCb.current();
      }
    };
    window.addEventListener("devicemotion", handler);
    return () => window.removeEventListener("devicemotion", handler);
  }, [shakeOn]);

  useEffect(() => {
    if (!micOn) return;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let raf = 0;
    let cancelled = false;

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        ctx.createMediaStreamSource(s).connect(analyser);
        const buf = new Uint8Array(analyser.fftSize);
        let loudSince = 0;
        let lastFire = 0;
        const tick = () => {
          analyser.getByteTimeDomainData(buf);
          let sum = 0;
          for (const v of buf) sum += ((v - 128) / 128) ** 2;
          const rms = Math.sqrt(sum / buf.length);
          const now = performance.now();
          if (rms > VOICE_LEVEL) {
            loudSince ||= now;
            if (now - loudSince > VOICE_HOLD_MS && now - lastFire > 4000) {
              lastFire = now;
              voiceCb.current();
            }
          } else {
            loudSince = 0;
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      })
      .catch(() => {
        setNote("Microphone blocked. Allow it in your browser to use this.");
        setMicOn(false);
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      ctx?.close();
    };
  }, [micOn]);

  async function enableShake() {
    setNote("");
    if (typeof DeviceMotionEvent === "undefined") {
      return setNote("No motion sensor here. Use the Play button instead.");
    }
    const Ctor = DeviceMotionEvent as MotionCtor;
    if (typeof Ctor.requestPermission === "function") {
      try {
        if ((await Ctor.requestPermission()) !== "granted") return setNote("Motion access was denied.");
      } catch {
        return setNote("Couldn't get motion access. Use the Play button instead.");
      }
    }
    setShakeOn(true);
    setNote("Shake your phone to play!");
  }

  return (
    <div className="glass p-4">
      <h2 className="mb-3 text-sm font-semibold">Extras</h2>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-ghost !min-h-[40px] text-sm" onClick={shakeOn ? () => setShakeOn(false) : enableShake} aria-pressed={shakeOn}>
          {shakeOn ? "Shake to play: on" : "Enable shake to play"}
        </button>
        <button className="btn btn-ghost !min-h-[40px] text-sm" onClick={() => setMicOn((v) => !v)} aria-pressed={micOn}>
          {micOn ? "Listening... (tap to stop)" : "Speak to wake"}
        </button>
      </div>
      <p className="mono mt-2 min-h-4 text-xs text-slate-400" role="status">{note}</p>
    </div>
  );
}
