"use client";

import { useEffect, useState } from "react";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import PetArt from "@/components/PetArt";
import PetBadge from "@/components/PetBadge";

interface Row {
  rank: number;
  petName: string;
  happiness: number;
  level: number;
  species: string | null;
  owner: string;
  stageName: string;
  bodyColor: string;
  eyeColor: string;
  accessory: string;
}

export default function Leaderboard() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/leaderboard")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Could not load the leaderboard"))))
      .then((d) => setRows(d.leaderboard))
      .catch((e) => setError(e.message));
  }, []);

  return (
    <>
      <Navbar />
      <main id="main" className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="text-3xl font-bold">Leaderboard</h1>
        <p className="mt-1 text-sm text-slate-300">Ranked by current happiness. Neglect shows up here fast.</p>
        <div className="glass mt-6 overflow-hidden">
          {error && <p className="p-5 text-rose-300">{error}</p>}
          {!rows && !error && <p className="mono p-5 text-sm text-slate-400">Loading...</p>}
          {rows && rows.length === 0 && <p className="p-5 text-slate-300">No pets yet. Be the first to hatch one.</p>}
          {rows && rows.length > 0 && (
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Top pets by happiness</caption>
              <thead className="mono border-b border-white/10 text-xs uppercase text-slate-400">
                <tr>
                  <th scope="col" className="px-4 py-3">#</th>
                  <th scope="col" className="px-4 py-3">Pet</th>
                  <th scope="col" className="px-4 py-3 text-right">Happiness</th>
                  <th scope="col" className="px-4 py-3 text-right">Level</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.rank} className="border-b border-white/5 last:border-0">
                    <td className={`mono px-4 py-3 ${r.rank <= 3 ? "text-neon" : "text-slate-400"}`}>{r.rank}</td>
                    <td className="px-4 py-3"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><PetArt species={r.species} eyeColor={r.eyeColor} className="h-9 w-9" fallback={<PetBadge {...r} />} /><div><span className="font-medium">{r.petName}</span><span className="mono block text-[11px] text-slate-400">{r.owner} · {r.stageName}</span></div></div></td>
                    <td className="mono px-4 py-3 text-right">{r.happiness}</td>
                    <td className="mono px-4 py-3 text-right">{r.level}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
