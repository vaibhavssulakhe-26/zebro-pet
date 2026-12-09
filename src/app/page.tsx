"use client";

import { motion } from "framer-motion";
import dynamic from "next/dynamic";
import Link from "next/link";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { SceneLoader } from "@/components/SceneShell";
import { useAuth } from "@/lib/auth-context";
import { DEFAULT_LOOK } from "@/lib/customize";
import { useDaylight } from "@/lib/daylight";
import { useState } from "react";

const JungleScene = dynamic(() => import("@/components/JungleScene"), {
  ssr: false,
  loading: () => <SceneLoader />,
});

const FEATURES = [
  { title: "A pet that lives without you", body: "Hunger, energy and mood keep ticking on our servers even when you're logged out. Come back to a robot with opinions." },
  { title: "Feed, charge, play", body: "Three care actions with real limits. Overfeed it and it tells you. Play too hard and it needs a nap." },
  { title: "Talk to it", body: "Chat with an AI personality that knows its own stats and what you did lately. A hungry bot complains about it." },
  { title: "Grow through 3 forms", body: "Level up to unlock Baby, Teen and Legendary bodies with new antennas, colours and glow." },
  { title: "Climb the leaderboard", body: "Happiness is ranked live, after decay. A neglected pet slides down the board." },
  { title: "Shake it, speak to it", body: "On phones, shake to play. Say something out loud to wake a sleepy bot. Audio never leaves your device." },
];

const STEPS = [
  { n: "01", title: "Create an account", body: "Sign up with an email and a password." },
  { n: "02", title: "Hatch your egg", body: "Crack the glowing egg and give your robot a name." },
  { n: "03", title: "Care and chat", body: "Keep the bars up, earn XP, and watch it evolve." },
];

export default function Home() {
  const { user } = useAuth();
  const daylight = useDaylight();
  const [species, setSpecies] = useState<"panther" | "panda">("panther");
  const [wave, setWave] = useState<{ type: "pet" | "feed" | "charge" | "play"; id: number } | null>(null);
  const cta = user ? "/dashboard" : "/signup";
  return (
    <>
      <Navbar />
      <main id="main">
        <section className="relative isolate min-h-[92dvh] overflow-hidden">
          <div className="absolute inset-x-0 bottom-0 h-[62%] md:inset-0 md:h-full" aria-label="Interactive 3D jungle with your robot pet">
            <JungleScene
              species={species}
              look={DEFAULT_LOOK}
              mood="happy"
              stage={2}
              glow={1}
              daylight={daylight}
              signal={wave}
              onPet={() => setWave({ type: "pet", id: Date.now() })}
              onBowl={() => setWave({ type: "feed", id: Date.now() })}
              onStation={() => setWave({ type: "charge", id: Date.now() })}
              onBall={() => setWave({ type: "play", id: Date.now() })}
            />
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink/80 via-ink/20 to-transparent md:bg-gradient-to-r md:from-ink/85 md:via-ink/30 md:to-transparent" />
          <div className="pointer-events-none relative mx-auto flex min-h-[92dvh] max-w-6xl flex-col justify-start px-4 pt-10 md:justify-center md:pt-0">
            <p className="mono mb-3 text-xs uppercase tracking-[0.25em] text-neon">A living robot companion</p>
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="max-w-xl text-4xl font-bold uppercase leading-[1.02] sm:text-6xl"
            >
              Meet your new <span className="bg-gradient-to-r from-neon to-violet bg-clip-text text-transparent">AI best friend.</span>
            </motion.h1>
            <p className="mt-4 max-w-md text-lg text-slate-200">
              Not just a virtual pet. A living personality that grows with you, even while you&apos;re away.
            </p>
            <div className="pointer-events-auto mt-6 flex flex-wrap gap-3">
              <Link href={cta} className="btn btn-primary">Hatch your pet</Link>
              <a href="#features" className="btn btn-ghost">Explore the world</a>
            </div>
            <div className="pointer-events-auto mt-5 flex items-center gap-2 text-sm" role="radiogroup" aria-label="Preview pet">
              {(["panther", "panda"] as const).map((sp) => (
                <button
                  key={sp}
                  role="radio"
                  aria-checked={species === sp}
                  onClick={() => setSpecies(sp)}
                  className={`min-h-[40px] rounded-full border px-4 capitalize ${species === sp ? "border-neon bg-neon/15 text-neon" : "border-white/25 text-slate-200"}`}
                >
                  {sp}
                </button>
              ))}
              <span className="mono ml-2 hidden text-xs text-slate-300 sm:inline">Tap the pet, the bowl, the charger or the ball</span>
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14">
          <h2 className="text-3xl font-bold">Features</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.05 }}
                className="glass p-5"
              >
                <h3 className="font-semibold text-neon">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{f.body}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14">
          <h2 className="text-3xl font-bold">How It Works</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="glass p-5">
                <span className="mono text-sm text-violet">{s.n}</span>
                <h3 className="mt-1 text-lg font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-slate-300">{s.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 text-center">
            <Link href={cta} className="btn btn-primary">Hatch your pet</Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
