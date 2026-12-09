"use client";

import { motion } from "framer-motion";
import dynamic from "next/dynamic";
import Link from "next/link";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { SceneLoader } from "@/components/SceneShell";
import { useAuth } from "@/lib/auth-context";

const PetScene = dynamic(() => import("@/components/PetScene"), {
  ssr: false,
  loading: () => <SceneLoader />,
});

const FEATURES = [
  { title: "A pet that lives without you", body: "Hunger, energy and mood keep ticking on our servers even when you're logged out. Come back to a robot with opinions." },
  { title: "Feed, charge, play", body: "Three care actions with real limits. Overfeed it and it tells you. Play too hard and it needs a nap." },
  { title: "Talk to it", body: "Chat with an AI personality that knows its own stats and what you did lately. A hungry bot complains about it." },
  { title: "Grow through 3 forms", body: "Level up to unlock Sprout, Spark and Prime bodies with new antennas, colours and glow." },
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
  const cta = user ? "/dashboard" : "/signup";
  return (
    <>
      <Navbar />
      <main id="main">
        <section className="mx-auto grid max-w-6xl items-center gap-6 px-4 pb-10 pt-8 md:grid-cols-2 md:pt-16">
          <div>
            <p className="mono mb-3 text-xs uppercase tracking-[0.25em] text-neon">Virtual robot companion</p>
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-4xl font-bold leading-[1.05] sm:text-6xl"
            >
              Meet Your New <span className="bg-gradient-to-r from-neon to-violet bg-clip-text text-transparent">AI Best Friend.</span>
            </motion.h1>
            <p className="mt-5 max-w-lg text-lg text-slate-300">
              Hatch a little robot, keep it fed and charged, and talk to it. It remembers how you treat it.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={cta} className="btn btn-primary">Get Started</Link>
              <a href="#how" className="btn btn-ghost">How it works</a>
            </div>
          </div>
          <div className="glass relative h-[340px] sm:h-[460px]" aria-label="3D robot preview">
            <PetScene mood="happy" stage={2} />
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
