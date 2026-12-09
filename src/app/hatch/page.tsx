"use client";

import { AnimatePresence, motion } from "framer-motion";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import ProtectedPage from "@/components/ProtectedPage";
import Customizer from "@/components/Customizer";
import { SceneLoader } from "@/components/SceneShell";
import type { HatchPhase } from "@/components/HatchScene";
import { api } from "@/lib/api-client";
import { DEFAULT_LOOK, Look } from "@/lib/customize";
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
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<{ pet: Pet | null }>("/api/pet")
      .then((r) => r.pet && router.replace("/dashboard"))
      .catch(() => {});
  }, [router]);

  useEffect(() => {
    if (phase !== "hatching") return;
    const t = setTimeout(() => setPhase("done"), REVEAL_DELAY);
    return () => clearTimeout(t);
  }, [phase]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    const petName = name.trim();
    if (petName.length < 2) return setError("Give your robot a name (2+ characters)");
    setSaving(true);
    try {
      await api("/api/pet/hatch", { method: "POST", json: { petName, look, personality } });
      router.replace("/dashboard");
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl text-center">
      <h1 className="text-3xl font-bold">
        {phase === "done" ? "It's alive!" : "Something is stirring..."}
      </h1>
      <p className="mt-2 text-slate-300">
        {phase === "idle" && "This egg has been glowing all night. Ready to meet what's inside?"}
        {phase === "hatching" && "Hold on tight..."}
        {phase === "done" && "Make it yours, then pick a name."}
      </p>

      <div className="glass relative mx-auto mt-6 h-[360px] sm:h-[440px]">
        <HatchScene phase={phase} look={look} />
      </div>

      <div className="mt-6 min-h-[120px] pb-10">
        <AnimatePresence mode="wait">
          {phase === "idle" && (
            <motion.button key="hatch" exit={{ opacity: 0 }} className="btn btn-primary !px-10 text-lg" onClick={() => setPhase("hatching")}>
              HATCH
            </motion.button>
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
