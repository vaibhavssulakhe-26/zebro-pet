"use client";

import { AnimatePresence, motion } from "framer-motion";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import ProtectedPage from "@/components/ProtectedPage";
import Customizer from "@/components/Customizer";
import PetArt from "@/components/PetArt";
import { SceneLoader } from "@/components/SceneShell";
import type { HatchPhase } from "@/components/HatchScene";
import { api } from "@/lib/api-client";
import { DEFAULT_LOOK, Look, SPECIES, SpeciesId } from "@/lib/customize";
import { useSpriteOk } from "@/lib/use-sprite";
import { NAME_MAX } from "@/lib/pet-config";
import type { Pet } from "@/lib/types";

const HatchScene = dynamic(() => import("@/components/HatchScene"), {
  ssr: false,
  loading: () => <SceneLoader label="Warming the egg" />,
});

// keep in step with HATCH_MS in HatchScene (not imported: that file is client-only 3D code)
const REVEAL_DELAY = 3900;

function HatchFlow() {
  const router = useRouter();
  const [phase, setPhase] = useState<HatchPhase>("idle");
  const [name, setName] = useState("");
  const [look, setLook] = useState<Look>(DEFAULT_LOOK);
  const [personality, setPersonality] = useState("curious");
  const [species, setSpecies] = useState<SpeciesId>("panther");
  const [revealed, setRevealed] = useState(false);
  const spriteOk = useSpriteOk(species) === true;
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<{ pet: Pet | null }>("/api/pet")
      .then((r) => r.pet && router.replace("/dashboard"))
      .catch(() => {});
  }, [router]);

  useEffect(() => {
    if (phase !== "hatching") return;
    const reveal = setTimeout(() => setRevealed(true), 2400);
    const t = setTimeout(() => setPhase("done"), REVEAL_DELAY);
    return () => {
      clearTimeout(reveal);
      clearTimeout(t);
    };
  }, [phase]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    const petName = name.trim();
    if (petName.length < 2) return setError("Give your robot a name (2+ characters)");
    setSaving(true);
    try {
      await api("/api/pet/hatch", { method: "POST", json: { petName, look, personality, species } });
      router.replace("/dashboard");
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl text-center">
      <h1 className="text-2xl font-bold sm:text-3xl">
        {phase === "done" ? "YOUR NEW BEST FRIEND IS HERE!" : "Something is stirring..."}
      </h1>
      <p className="mt-2 text-slate-300">
        {phase === "idle" && "This egg has been glowing all night. Ready to meet what's inside?"}
        {phase === "hatching" && "Hold on tight..."}
        {phase === "done" && "Make it yours, then pick a name."}
      </p>

      <div className="glass relative mx-auto mt-6 h-[360px] sm:h-[440px]">
        <HatchScene phase={phase} look={look} showRobot={!spriteOk} />
        <AnimatePresence>
          {revealed && spriteOk && (
            <motion.div
              initial={{ opacity: 0, scale: 0.3, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 120, damping: 14 }}
              className="pointer-events-none absolute inset-0 grid place-items-center p-6"
            >
              <PetArt species={species} eyeColor={look.eyeColor} alt={`Your new ${species}`} className="max-h-full max-w-full" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="mt-6 min-h-[120px] pb-10">
        <AnimatePresence mode="wait">
          {phase === "idle" && (
            <motion.div key="hatch" exit={{ opacity: 0 }} className="space-y-5">
              <fieldset>
                <legend className="mb-3 text-sm font-medium">Who is inside?</legend>
                <div className="mx-auto grid max-w-md grid-cols-2 gap-3" role="radiogroup" aria-label="Species">
                  {SPECIES.map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      role="radio"
                      aria-checked={species === sp.id}
                      onClick={() => setSpecies(sp.id)}
                      className={`glass flex flex-col items-center gap-1 p-3 transition ${species === sp.id ? "!border-neon shadow-[0_0_24px_-4px_#22d3ee]" : "opacity-80"}`}
                    >
                      <div className="grid h-24 w-full place-items-center">
                        <PetArt species={sp.id} className="max-h-24" fallback={<span className="mono text-xs text-slate-400">art coming soon</span>} />
                      </div>
                      <span className="font-semibold">{sp.label}</span>
                      <span className="text-xs text-slate-400">{sp.blurb}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
              <button className="btn btn-primary !px-10 text-lg" onClick={() => setPhase("hatching")}>
                HATCH
              </button>
            </motion.div>
          )}
          {phase === "done" && (
            <motion.form
              key="name"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              onSubmit={save}
              className="glass mx-auto flex max-w-md flex-col gap-4 p-5 text-left"
            >
              <Customizer look={look} onLook={setLook} personality={personality} onPersonality={setPersonality} />
              <label className="text-sm">
                Name your robot
                <input
                  className="field mt-1"
                  value={name}
                  maxLength={NAME_MAX}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Bolt"
                  autoFocus
                />
              </label>
              {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
              <button className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : "Welcome home"}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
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
