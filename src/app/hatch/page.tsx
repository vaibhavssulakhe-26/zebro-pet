"use client";

import { AnimatePresence, motion } from "framer-motion";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import ProtectedPage from "@/components/ProtectedPage";
import { SceneLoader } from "@/components/SceneShell";
import type { HatchPhase } from "@/components/HatchScene";
import { api } from "@/lib/api-client";
import { DEFAULT_LOOK, PERSONALITIES } from "@/lib/customize";
import { NAME_MAX } from "@/lib/pet-config";
import { sfx } from "@/lib/sound";
import type { Pet } from "@/lib/types";

const HatchScene = dynamic(() => import("@/components/HatchScene"), {
  ssr: false,
  loading: () => <SceneLoader label="Warming the egg" />,
});

// keep in step with HATCH_MS in HatchScene (not imported: that file is client-only 3D code)
const REVEAL_DELAY = 3900;

const PERSONALITY_BLURB: Record<string, string> = {
  curious: "asks questions, loves exploring",
  calm: "steady and soft-spoken",
  playful: "jokes and games all day",
  dramatic: "everything is a big moment",
  quiet: "few words, big heart",
};

function HatchFlow() {
  const router = useRouter();
  const [phase, setPhase] = useState<HatchPhase>("idle");
  const [name, setName] = useState("");
  const [personality, setPersonality] = useState("curious");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<{ pet: Pet | null }>("/api/pet")
      .then((r) => r.pet && router.replace("/dashboard"))
      .catch(() => {});
  }, [router]);

  useEffect(() => {
    if (phase !== "hatching") return;
    // shaking: a few cracks that speed up, then the shimmer at the reveal
    const cracks = [300, 800, 1300, 1700, 2000, 2250].map((ms) => setTimeout(() => sfx("crack"), ms));
    const reveal = setTimeout(() => sfx("hatch"), 2400);
    const t = setTimeout(() => setPhase("done"), REVEAL_DELAY);
    return () => {
      cracks.forEach(clearTimeout);
      clearTimeout(reveal);
      clearTimeout(t);
    };
  }, [phase]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    const petName = name.trim();
    if (petName.length < 2) return setError("Give your panda a name (2+ characters)");
    setSaving(true);
    try {
      await api("/api/pet/hatch", { method: "POST", json: { petName, look: DEFAULT_LOOK, personality, species: "panda" } });
      router.replace("/dashboard");
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <div className="-mx-4 -my-6">
      <div className="relative h-[100dvh] min-h-[560px] overflow-hidden">
        <HatchScene phase={phase} />

        <div className="pointer-events-none absolute inset-x-0 top-20 text-center">
          <h1 className="text-2xl font-bold drop-shadow sm:text-4xl">
            {phase === "done" ? "YOUR NEW BEST FRIEND IS HERE!" : phase === "hatching" ? "Hold on tight..." : "Something is stirring..."}
          </h1>
          {phase === "idle" && <p className="mt-1 text-sm text-slate-200">A glowing egg has been waiting on the pedestal all evening.</p>}
        </div>

        <div className="absolute inset-x-0 bottom-0 flex justify-center p-4 pb-8">
          <AnimatePresence mode="wait">
            {phase === "idle" && (
              <motion.button key="hatch" exit={{ opacity: 0 }} className="btn btn-primary !px-12 !py-4 text-xl" onClick={() => setPhase("hatching")}>
                HATCH
              </motion.button>
            )}
            {phase === "done" && (
              <motion.form
                key="name"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={save}
                className="glass flex w-full max-w-md flex-col gap-4 bg-ink/70 p-5 text-left backdrop-blur-md"
              >
                <label className="text-sm">
                  Name your panda
                  <input className="field mt-1" value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} placeholder="e.g. Bolt" autoFocus />
                </label>
                <fieldset>
                  <legend className="mb-2 text-sm font-medium">Personality</legend>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Personality">
                    {PERSONALITIES.map((p) => (
                      <button
                        key={p}
                        type="button"
                        role="radio"
                        aria-checked={personality === p}
                        title={PERSONALITY_BLURB[p]}
                        onClick={() => setPersonality(p)}
                        className={`min-h-[40px] rounded-full border px-3 text-sm capitalize ${personality === p ? "border-neon bg-neon/15 text-neon" : "border-white/20 text-slate-300"}`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  <p className="mono mt-2 text-[11px] text-slate-400">{PERSONALITY_BLURB[personality]}</p>
                </fieldset>
                {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
                <button className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "MEET MY PET"}</button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <ProtectedPage>
      <HatchFlow />
    </ProtectedPage>
  );
}
