"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Joystick from "@/components/Joystick";
import Logo from "@/components/Logo";
import { SceneLoader } from "@/components/SceneShell";
import SoundToggle from "@/components/SoundToggle";
import { useAuth } from "@/lib/auth-context";
import { setMuted, sfx } from "@/lib/sound";

const TrailScene = dynamic(() => import("@/components/TrailScene"), { ssr: false, loading: () => <SceneLoader label="Lighting the trail" /> });

const TRAIL_M = 62; // approximate path length in metres, for the distance counter

const STAGES = [
  { title: "Meet the pet", kind: "Signboard", body: "Meet your robot panda: its own look, voice and personality, and it remembers how you treat it." },
  { title: "Hatch and customise", kind: "Stone tablet", body: "Crack a glowing egg on its pedestal, watch the panda emerge, then give it a name and a personality." },
  { title: "Real-time needs", kind: "Banner", body: "Hunger, energy and mood keep changing on our servers while you are away. Come back to a pet with opinions." },
  { title: "Chat with your pet", kind: "Signboard", body: "Talk or type. Say \"come here\" or \"let's go for a walk\" and it really does it, answering in its own voice." },
  { title: "Play and explore", kind: "Stone tablet", body: "Feed, charge and play, then dash through the jungle for 60 seconds collecting fireflies and dodging glitches." },
  { title: "Leaderboard", kind: "Banner", body: "The happiest pets are ranked live. A neglected pet slides down the board fast." },
  { title: "Start your adventure", kind: "Signboard", body: "Your trail begins with an egg. Sign up and hatch your first companion." },
];
const N = STAGES.length;
const STOP_P = [0.03, 0.17, 0.32, 0.48, 0.63, 0.79, 0.94];

export default function Home() {
  const { user } = useAuth();
  const calm = !!useReducedMotion();
  const [started, setStarted] = useState(false);
  const species = "panda" as const;
  const [progress, setProgress] = useState(0);
  const [mapOpen, setMapOpen] = useState(false);
  const [roamUi, setRoamUi] = useState(false);
  const progressRef = useRef(0);
  const roam = useRef({ x: 0, y: 0 });
  const roaming = useRef(false);
  const keys = useRef<Record<string, boolean>>({});

  const cta = user ? "/dashboard" : "/signup";
  const stage = Math.min(N - 1, Math.max(0, STOP_P.reduce((best, p, i) => (Math.abs(progress - p) < Math.abs(progress - STOP_P[best]) ? i : best), 0)));

  // lock scrolling behind the intro
  useEffect(() => {
    document.documentElement.style.overflow = started ? "" : "hidden";
    return () => void (document.documentElement.style.overflow = "");
  }, [started]);

  // native scroll drives the pet along the path
  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      progressRef.current = p;
      setProgress(p);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const toProgress = useCallback(
    (p: number) => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo({ top: p * max, behavior: calm ? "auto" : "smooth" });
    },
    [calm],
  );

  // keyboard: Space / Up advance the trail, Down goes back, WASD roams
  useEffect(() => {
    if (!started) return;
    const typing = (e: KeyboardEvent) => ["INPUT", "TEXTAREA", "BUTTON", "A"].includes((e.target as HTMLElement)?.tagName);
    const kd = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d"].includes(k) && !typing(e)) keys.current[k] = true;
      if (typing(e) && e.key !== "ArrowUp") return;
      if (e.key === " " || e.key === "ArrowUp") {
        e.preventDefault();
        window.scrollBy({ top: window.innerHeight * 0.4, behavior: calm ? "auto" : "smooth" });
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        window.scrollBy({ top: -window.innerHeight * 0.4, behavior: calm ? "auto" : "smooth" });
      }
    };
    const ku = (e: KeyboardEvent) => (keys.current[e.key.toLowerCase()] = false);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => {
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
    };
  }, [started, calm]);

  // WASD feeds the same vector the joystick uses
  useEffect(() => {
    const id = setInterval(() => {
      const k = keys.current;
      if (k["w"] || k["a"] || k["s"] || k["d"]) {
        roam.current.x = (k["d"] ? 1 : 0) - (k["a"] ? 1 : 0);
        roam.current.y = (k["s"] ? 1 : 0) - (k["w"] ? 1 : 0);
      } else if (!joyHeld.current) {
        roam.current.x = 0;
        roam.current.y = 0;
      }
      setRoamUi((v) => (v !== roaming.current ? roaming.current : v));
    }, 60);
    return () => clearInterval(id);
  }, []);
  const joyHeld = useRef(false);

  // sound blip when the stage changes
  const lastStage = useRef(0);
  useEffect(() => {
    if (started && lastStage.current !== stage) sfx("collect");
    lastStage.current = stage;
  }, [stage, started]);

  const dist = Math.round(progress * TRAIL_M);
  const s = STAGES[stage];

  return (
    <div className="relative">
      <div className="fixed inset-0 z-0" aria-label="Interactive 3D forest trail">
        <TrailScene species={species} progress={progressRef} roam={roam} roaming={roaming} started={started} />
      </div>

      {/* long page: native scroll */}
      <div className="relative z-0 h-[700vh]" aria-hidden />

      {/* screen-reader copy of every stage */}
      <ol className="sr-only">
        {STAGES.map((st, i) => (
          <li key={i}>{`Stage ${i + 1}: ${st.title}. ${st.body}`}</li>
        ))}
      </ol>

      {started && (
        <>
          {/* HUD */}
          <div className="fixed left-3 top-3 z-20 flex flex-wrap items-center gap-2 text-xs">
            <span className="mono rounded-full border border-neon/40 bg-ink/75 px-3 py-1.5 backdrop-blur">Stage {String(stage + 1).padStart(2, "0")}/{String(N).padStart(2, "0")}</span>
            <span className="mono rounded-full border border-white/20 bg-ink/75 px-3 py-1.5 backdrop-blur">{dist} m</span>
            <span className="rounded-full border border-white/20 bg-ink/75 px-3 py-1.5 font-semibold backdrop-blur">Zebro</span>
          </div>
          <div className="fixed right-3 top-3 z-20 flex flex-wrap justify-end gap-2">
            <button className="btn btn-ghost !min-h-[36px] !bg-ink/75 !px-3 text-xs backdrop-blur" onClick={() => setMapOpen(true)}>Trail map</button>
            <Link href={user ? "/dashboard" : "/login"} className="btn btn-ghost !min-h-[36px] !bg-ink/75 !px-3 text-xs backdrop-blur">
              {user ? "My pet" : "Log in"}
            </Link>
          </div>

          {/* stage dots */}
          <nav aria-label="Trail stages" className="fixed right-3 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-2.5">
            {STAGES.map((st, i) => (
              <button
                key={i}
                onClick={() => toProgress(STOP_P[i])}
                aria-label={`Go to stage ${i + 1}: ${st.title}`}
                aria-current={i === stage ? "step" : undefined}
                title={st.title}
                className="group grid h-6 w-6 place-items-center"
              >
                <span
                  className={`block rounded-full border transition-all ${i === stage ? "h-3.5 w-3.5 border-neon bg-neon shadow-[0_0_10px_#22d3ee]" : "h-2.5 w-2.5 border-white/60 bg-white/20 group-hover:bg-white/60"}`}
                />
              </button>
            ))}
          </nav>

          {/* stage signboard (HTML overlay) */}
          <AnimatePresence mode="wait">
            <motion.section
              key={stage}
              initial={{ opacity: 0, y: calm ? 0 : 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: calm ? 0 : 0.35 }}
              className={`fixed inset-x-3 bottom-40 z-10 mx-auto max-w-md rounded-2xl border p-5 shadow-2xl backdrop-blur-md sm:bottom-12 sm:left-auto sm:right-8 sm:mx-0 ${
                s.kind === "Signboard"
                  ? "border-amber-700/70 bg-[#3b2713]/85"
                  : s.kind === "Stone tablet"
                    ? "border-slate-400/50 bg-slate-700/70"
                    : "border-violet/60 bg-[#2a1458]/80"
              }`}
              aria-live="polite"
            >
              <p className="mono text-[11px] uppercase tracking-[0.25em] text-amber-200/80">{s.kind} · {String(stage + 1).padStart(2, "0")}</p>
              <h2 className="mt-1 text-2xl font-bold sm:text-3xl">{s.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-100">{s.body}</p>
              {stage === N - 1 && (
                <Link href={cta} className="btn btn-primary mt-4 w-full !py-4 text-lg">
                  {user ? "Go to your pet" : "Sign up and start"}
                </Link>
              )}
              {stage === 5 && (
                <Link href="/leaderboard" className="btn btn-ghost mt-4 !min-h-[40px] text-sm">See the board</Link>
              )}
            </motion.section>
          </AnimatePresence>

          {/* roam controls */}
          <div
            className="fixed bottom-4 left-4 z-20 select-none"
            onPointerDown={() => (joyHeld.current = true)}
            onPointerUp={() => (joyHeld.current = false)}
            onPointerCancel={() => (joyHeld.current = false)}
          >
            <Joystick value={roam} />
          </div>
          {roamUi && (
            <button className="btn btn-primary fixed bottom-4 right-4 z-20 !min-h-[40px] text-sm" onClick={() => {
                roaming.current = false;
                roam.current.x = 0;
                roam.current.y = 0;
                setRoamUi(false);
              }}>
              Back to the trail
            </button>
          )}
          <p className="mono pointer-events-none fixed bottom-1 left-1/2 z-10 hidden -translate-x-1/2 text-[10px] text-slate-300/80 sm:block">
            Scroll, Space or ↑ to walk the trail · WASD or the joystick to wander
          </p>
        </>
      )}

      <div className="fixed bottom-4 right-4 z-30 hidden sm:block" style={{ bottom: roamUi ? "4.5rem" : undefined }}>
        <SoundToggle className="!bg-ink/75 backdrop-blur" />
      </div>
      <div className="fixed left-1/2 top-3 z-30 -translate-x-1/2 sm:hidden">
        <SoundToggle className="!bg-ink/75 !px-3 !text-xs backdrop-blur" />
      </div>

      {/* trail map */}
      <AnimatePresence>
        {mapOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 grid place-items-center bg-ink/85 p-4 backdrop-blur"
            role="dialog"
            aria-modal="true"
            aria-label="Trail map"
            onKeyDown={(e) => e.key === "Escape" && setMapOpen(false)}
          >
            <div className="glass w-full max-w-md p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xl font-bold">Trail map</h2>
                <button className="btn btn-ghost !min-h-[36px] !px-3 text-sm" onClick={() => setMapOpen(false)} autoFocus>Close</button>
              </div>
              <ol className="space-y-2">
                {STAGES.map((st, i) => (
                  <li key={i}>
                    <button
                      className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left ${i === stage ? "border-neon bg-neon/10" : "border-white/15"}`}
                      onClick={() => {
                        setMapOpen(false);
                        toProgress(STOP_P[i]);
                      }}
                    >
                      <span className="mono text-sm text-neon">{String(i + 1).padStart(2, "0")}</span>
                      <span className="font-medium">{st.title}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* intro */}
      <AnimatePresence>
        {!started && (
          <motion.div
            exit={{ opacity: 0 }}
            transition={{ duration: calm ? 0 : 0.6 }}
            className="fixed inset-0 z-50 grid place-items-center bg-[#05070f] p-6 text-center"
          >
            <div className="space-y-6">
              <div className="scale-150 inline-block"><Logo /></div>
              <p className="mx-auto max-w-xs text-sm text-slate-300">A glowing robot pet, a dark forest, and a trail to follow.</p>
              <div className="flex flex-col justify-center gap-3 sm:flex-row">
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    setMuted(false);
                    setStarted(true);
                  }}
                >
                  Start the trail
                </button>
                <button className="btn btn-ghost" onClick={() => setStarted(true)}>Start muted</button>
              </div>
              <p className="mono text-[11px] text-slate-500">Sound is off unless you choose it. Toggle it any time.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
