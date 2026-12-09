"use client";

import { useEffect, useState } from "react";
import PetArt from "@/components/PetArt";
import PetBadge from "@/components/PetBadge";
import ProtectedPage from "@/components/ProtectedPage";
import { api } from "@/lib/api-client";

interface Profile {
  username: string;
  memberSince: number;
  pet: { petName: string; level: number; stageName: string; personality: string; species: string | null; bodyColor: string; eyeColor: string; accessory: string } | null;
  totalActions: number;
  achievements: { id: string; title: string; desc: string; unlocked: boolean }[];
}

function ProfileView() {
  const [p, setP] = useState<Profile | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Profile>("/api/profile").then(setP).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="py-16 text-center text-rose-300">{error}</p>;
  if (!p) return <p className="mono py-16 text-center text-sm text-slate-400">Loading profile...</p>;

  const stats = [
    ["Pet", p.pet ? `${p.pet.petName}${p.pet.species ? ` the ${p.pet.species}` : ""}` : "Not hatched"],
    ["Level", p.pet ? `${p.pet.level} (${p.pet.stageName})` : "-"],
    ["Personality", p.pet?.personality ?? "-"],
    ["Care actions", String(p.totalActions)],
    ["Member since", new Date(p.memberSince).toLocaleDateString(undefined, { dateStyle: "medium" })],
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="glass p-6">
        <p className="mono text-xs text-neon">PROFILE</p>
        <h1 className="text-3xl font-bold">{p.username}</h1>
        {p.pet && (
          <div className="mt-3 flex items-center gap-4">
            <PetArt species={p.pet.species} eyeColor={p.pet.eyeColor} className="h-28 w-28" fallback={<PetBadge {...p.pet} />} />
          </div>
        )}
        <dl className="mt-5 grid grid-cols-2 gap-4">
          {stats.map(([k, v]) => (
            <div key={k}>
              <dt className="mono text-xs text-slate-400">{k}</dt>
              <dd className="font-semibold capitalize">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="glass p-6">
        <h2 className="mb-4 font-semibold">Achievements</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {p.achievements.map((a) => (
            <li
              key={a.id}
              className={`rounded-xl border p-3 ${a.unlocked ? "border-neon/40 bg-neon/5" : "border-white/10 opacity-50"}`}
            >
              <p className="text-sm font-semibold">{a.title}</p>
              <p className="text-xs text-slate-300">{a.desc}</p>
              <p className="mono mt-1 text-[10px] uppercase text-slate-400">{a.unlocked ? "Unlocked" : "Locked"}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <ProtectedPage>
      <ProfileView />
    </ProtectedPage>
  );
}
