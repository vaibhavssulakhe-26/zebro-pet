"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Microphone -> text (browser SpeechRecognition) and text -> pet voice (browser speech synthesis).
// Audio never leaves the browser; only the recognized text goes to /api/chat.

type Rec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

const VOICES = {
  panda: { pitch: 1.55, rate: 1.1, hints: ["samantha", "zira", "female", "google us english", "karen", "aria"] },
  panther: { pitch: 0.55, rate: 0.9, hints: ["daniel", "david", "male", "google uk english male", "alex", "guy"] },
};

function pickVoice(species: "panda" | "panther") {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
  for (const h of VOICES[species].hints) {
    const hit = voices.find((v) => v.name.toLowerCase().includes(h));
    if (hit) return hit;
  }
  return voices[0] ?? null;
}

export function usePetVoice(species: "panda" | "panther" | null, onHeard: (text: string) => void) {
  const [sttOk, setSttOk] = useState(false);
  const [ttsOk, setTtsOk] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState("");
  const mouth = useRef(0);

  const rec = useRef<Rec | null>(null);
  const heard = useRef(onHeard);
  heard.current = onHeard;
  const stream = useRef<MediaStream | null>(null);
  const audioCtx = useRef<AudioContext | null>(null);
  const raf = useRef(0);
  const pulse = useRef(0);

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    setSttOk(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
    setTtsOk("speechSynthesis" in window);
  }, []);

  const stopMeter = useCallback(() => {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    audioCtx.current?.close().catch(() => {});
    audioCtx.current = null;
    setLevel(0);
  }, []);

  const stop = useCallback(() => {
    rec.current?.abort();
    rec.current = null;
    setListening(false);
    stopMeter();
  }, [stopMeter]);

  const start = useCallback(async () => {
    setError("");
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return setError("Voice input isn't supported in this browser. Use the text box instead.");
    window.speechSynthesis?.cancel(); // don't listen to the pet talking
    try {
      // the mic permission prompt appears here, after the click
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = media;
      const ctx = new AudioContext();
      audioCtx.current = ctx;
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      ctx.createMediaStreamSource(media).connect(an);
      const buf = new Uint8Array(an.fftSize);
      let last = 0;
      const tick = (now: number) => {
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += ((v - 128) / 128) ** 2;
        if (now - last > 70) {
          last = now;
          setLevel(Math.min(1, Math.sqrt(sum / buf.length) * 4));
        }
        raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    } catch {
      setError("Microphone blocked. Allow it in the address bar, or type instead.");
      return;
    }
    const r = new Ctor();
    r.lang = "en-US";
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => {
      const text = String(e.results[e.results.length - 1][0].transcript).trim();
      if (text) heard.current(text);
    };
    r.onerror = (e) => {
      if (e.error !== "aborted" && e.error !== "no-speech") setError(`Couldn't hear that (${e.error}).`);
    };
    r.onend = () => {
      setListening(false);
      stopMeter();
    };
    rec.current = r;
    setListening(true);
    r.start();
  }, [stopMeter]);

  const speak = useCallback(
    (text: string) => {
      if (!voiceOn || !ttsOk || !species) return;
      const synth = window.speechSynthesis;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const cfg = VOICES[species];
      u.pitch = cfg.pitch;
      u.rate = cfg.rate;
      const v = pickVoice(species);
      if (v) u.voice = v;
      const t0 = performance.now();
      let alive = true;
      const loop = () => {
        if (!alive) return;
        // mouth flaps with the speech; word boundaries add a stronger beat
        pulse.current *= 0.88;
        const flap = 0.25 + 0.3 * Math.abs(Math.sin((performance.now() - t0) / 90));
        mouth.current = Math.min(1, Math.max(flap, pulse.current));
        requestAnimationFrame(loop);
      };
      u.onstart = () => {
        setSpeaking(true);
        requestAnimationFrame(loop);
      };
      u.onboundary = () => (pulse.current = 1);
      const done = () => {
        alive = false;
        mouth.current = 0;
        setSpeaking(false);
      };
      u.onend = done;
      u.onerror = done;
      synth.speak(u);
    },
    [voiceOn, ttsOk, species],
  );

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel();
    mouth.current = 0;
    setSpeaking(false);
  }, []);

  useEffect(
    () => () => {
      rec.current?.abort();
      stopMeter();
      window.speechSynthesis?.cancel();
    },
    [stopMeter],
  );

  // some browsers load voices late
  useEffect(() => {
    const s = typeof window !== "undefined" ? window.speechSynthesis : null;
    s?.getVoices();
  }, []);

  return { sttOk, ttsOk, listening, speaking, voiceOn, setVoiceOn, level, error, start, stop, speak, stopSpeaking, mouth };
}
