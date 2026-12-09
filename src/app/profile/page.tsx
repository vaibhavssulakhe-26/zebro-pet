"use client";

import { useEffect, useState } from "react";
import { PetThumb, ViewHost } from "@/components/pet3d/ViewHost";
import ProtectedPage from "@/components/ProtectedPage";
import { api } from "@/lib/api-client";

interface Profile {
  username: string;
  memberSince: number;
  pet: { petName: string; level: number; stageName: string; personality: string; mood?: string } | null;
  totalActions: number;
  history: { id: string; actionType: string; createdAt: number }[];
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
    ["Pet", p.pet ? `${p.pet.petName} the panda` : "Not hatched"],
    ["Level", p.pet ? `${p.pet.level} (${p.pet.stageName})` : "-"],
    ["Personality", p.pet?.personality ?? "-"],
    ["Care actions", String(p.totalActions)],
    ["Member since", new Date(p.memberSince).toLocaleDateString(undefined, { dateStyle: "medium" })],
  ];

  return (
    <ViewHost>
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="glass p-6">
        <p className="mono text-xs text-neon">PROFILE</p>
        <h1 className="text-3xl font-bold">{p.username}</h1>
        {p.pet && (
          <PetThumb label={`${p.pet.petName} the panda, turning slowly`} className="mt-3 h-56 w-full sm:h-72" />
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
        <h2 className="mb-3 font-semibold">Personality and growth</h2>
        <p className="text-sm text-slate-300">
          {p.pet ? `${p.pet.petName} is a ${p.pet.personality} panda, currently a ${p.pet.stageName}. Baby Bot (levels 1-4) becomes Teen Bot at level 5 and Legendary Bot at level 10.` : "Hatch a pet to start its story."}
        </p>
        <h2 className="mb-2 mt-5 font-semibold">Care history</h2>
        {p.history.length === 0 ? (
          <p className="text-sm text-slate-400">No care yet.</p>
        ) : (
          <ul className="mono space-y-1 text-xs text-slate-300">
            {p.history.map((h) => (
              <li key={h.id} className="flex justify-between">
                <span className="capitalize">{h.actionType}</span>
                <span className="text-slate-500">{new Date(h.createdAt).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })}</span>
              </li>
            ))}
          </ul>
        )}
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
    </ViewHost>
  );
}

export default function Page() {
  return (
    <ProtectedPage>
      <ProfileView />
    </ProtectedPage>
  );
}
