"use client";

import { AnimatePresence, motion } from "framer-motion";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Joystick from "@/components/Joystick";
import type { Game, GameEvent } from "@/components/PlayScene";
import ProtectedPage from "@/components/ProtectedPage";
import { SceneLoader } from "@/components/SceneShell";
import SoundToggle from "@/components/SoundToggle";
import { api } from "@/lib/api-client";
import { glowLevel } from "@/lib/customize";
import { useDaylight } from "@/lib/daylight";
import { EXPLORE } from "@/lib/pet-config";
import { sfx } from "@/lib/sound";
import type { Pet } from "@/lib/types";

const PlayScene = dynamic(() => import("@/components/PlayScene"), {
  ssr: false,
  loading: () => <SceneLoader label="Growing the jungle" />,
});

type Phase = "ready" | "playing" | "submitting" | "results";

interface Result {
  score: number;
  happinessGain: number;
  xpGain: number;
  leveledUp: boolean;
}

function Explore() {
  const router = useRouter();
  const daylight = useDaylight();
  const [pet, setPet] = useState<Pet | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [runId, setRunId] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [hud, setHud] = useState({ time: EXPLORE.durationSec, fireflies: 0, fruits: 0, hits: 0 });
  const game = useRef<Game>({ fireflies: 0, fruits: 0, hits: 0, time: EXPLORE.durationSec });
  const joy = useRef({ x: 0, y: 0 });

  useEffect(() => {
    api<{ pet: Pet | null }>("/api/pet")
      .then((r) => (r.pet ? setPet(r.pet) : router.replace("/hatch")))
      .catch((e) => setError(e.message));
  }, [router]);

  // HUD reads the game state a few times a second; the game loop itself never touches React
  useEffect(() => {
    if (phase !== "playing") return;
    const id = setInterval(() => setHud({ ...game.current, time: Math.ceil(game.current.time) }), 150);
    return () => clearInterval(id);
  }, [phase]);

  const start = useCallback(async () => {
    setError("");
    try {
      await api("/api/play/start", { method: "POST" });
      game.current = { fireflies: 0, fruits: 0, hits: 0, time: EXPLORE.durationSec };
      setHud({ time: EXPLORE.durationSec, fireflies: 0, fruits: 0, hits: 0 });
      setRunId((n) => n + 1);
      setPhase("playing");
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  const finish = useCallback(async () => {
    setPhase("submitting");
    const g = game.current;
    try {
      const r = await api<Result & { pet: Pet }>("/api/play/finish", {
        method: "POST",
        json: { fireflies: g.fireflies, fruits: g.fruits, hits: g.hits },
      });
      setResult(r);
      setPet(r.pet);
      if (r.leveledUp) sfx("level");
    } catch (e) {
      setError((e as Error).message);
      setResult(null);
    }
    setPhase("results");
  }, []);

  const onEvent = useCallback(
    (e: GameEvent) => {
      if (e === "firefly" || e === "fruit") sfx("collect");
      else if (e === "hit") sfx("hit");
      else if (e === "end") void finish();
    },
    [finish],
  );

  if (!pet) {
    return <p className="mono py-24 text-center text-sm text-slate-400" role="status">{error || "Loading..."}</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Explore the garden</h1>
        <div className="flex gap-2">
          <SoundToggle />
          <Link href="/dashboard" className="btn btn-ghost !min-h-[40px] text-sm">Back to {pet.petName}</Link>
        </div>
      </div>

      <div className="glass relative h-[70dvh] min-h-[420px] overflow-hidden">
        <PlayScene
          runId={runId}
          running={phase === "playing"}
          game={game}
          joy={joy}
          species={pet.species}
          look={pet}
          mood={pet.mood}
          stage={pet.stage}
          glow={glowLevel(pet.hunger, pet.energy, pet.happiness)}
          daylight={daylight}
          onEvent={onEvent}
        />

        {phase === "playing" && (
          <>
            <div className="pointer-events-none absolute inset-x-3 top-3 flex justify-between gap-2 text-xs">
              <span className="mono rounded-full bg-ink/70 px-3 py-1.5 text-neon">{hud.time}s</span>
              <span className="mono rounded-full bg-ink/70 px-3 py-1.5 text-amber-200">fireflies {hud.fireflies}</span>
              <span className="mono rounded-full bg-ink/70 px-3 py-1.5 text-orange-300">fruit {hud.fruits}</span>
              <span className="mono rounded-full bg-ink/70 px-3 py-1.5 text-fuchsia-300">glitches {hud.hits}</span>
            </div>
            <div className="absolute bottom-4 left-4 hidden [@media(pointer:coarse)]:block">
              <Joystick value={joy} />
            </div>
            <p className="mono pointer-events-none absolute bottom-3 right-4 text-[11px] text-slate-200/80 [@media(pointer:coarse)]:hidden">
              WASD / arrow keys to move
            </p>
          </>
        )}

        <AnimatePresence>
          {phase !== "playing" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 grid place-items-center bg-ink/60 p-4 backdrop-blur-sm"
            >
              <div className="glass max-w-sm space-y-3 p-6 text-center">
                {phase === "results" ? (
                  <>
                    <h2 className="text-2xl font-bold">{result ? "Nice run!" : "Run over"}</h2>
                    {result ? (
                      <>
                        <p className="mono text-4xl text-neon">{result.score}</p>
                        <p className="text-sm text-slate-300">
                          +{result.happinessGain} happiness, +{result.xpGain} XP
                          {result.leveledUp && " · Level up!"}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm text-rose-300">{error}</p>
                    )}
                  </>
                ) : phase === "submitting" ? (
                  <p className="mono text-sm text-slate-300" role="status">Counting your score...</p>
                ) : (
                  <>
                    <h2 className="text-2xl font-bold">60 seconds in the garden</h2>
                    <p className="text-sm text-slate-300">
                      Grab fireflies (1) and energy fruit (3). Dodge the dark glitch blobs, they cost points and slow you down.
                      {pet.energy < EXPLORE.minEnergy && ` ${pet.petName} is too tired right now. Charge first.`}
                    </p>
                    {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
                  </>
                )}
                {phase !== "submitting" && (
                  <button className="btn btn-primary w-full" onClick={start}>
                    {phase === "results" ? "Play again" : "Start"}
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <ProtectedPage>
      <Explore />
    </ProtectedPage>
  );
}
