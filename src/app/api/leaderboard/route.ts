import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { db } from "@/lib/firebase-admin";
import { applyDecay, levelFromXp } from "@/lib/pet-engine";
import { LEADERBOARD_SIZE } from "@/lib/pet-config";

// public on purpose: rank, name, happiness, level and cosmetic look only
export async function GET() {
  try {
    const snap = await db().collection("pets").limit(500).get();
    const now = Date.now();
    const rows = snap.docs.map((d) => {
      const p = d.data();
      const stats = applyDecay(
        { hunger: p.hunger, energy: p.energy, happiness: p.happiness },
        (p.lastUpdatedAt as Timestamp).toMillis(),
        now,
      );
      return {
        petName: p.petName as string,
        happiness: Math.round(stats.happiness),
        level: levelFromXp(p.experience ?? 0),
        bodyColor: (p.bodyColor as string) ?? "midnight",
        eyeColor: (p.eyeColor as string) ?? "cyan",
        accessory: (p.accessory as string) ?? "none",
      };
    });
    rows.sort((a, b) => b.happiness - a.happiness || b.level - a.level);
    const top = rows.slice(0, LEADERBOARD_SIZE).map((r, i) => ({ rank: i + 1, ...r }));
    return NextResponse.json(
      { leaderboard: top },
      { headers: { "Cache-Control": "public, s-maxage=10, stale-while-revalidate=30" } },
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not load leaderboard" }, { status: 500 });
  }
}
