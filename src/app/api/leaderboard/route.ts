import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { ConfigError, db } from "@/lib/firebase-admin";
import { applyDecay, levelFromXp, stageFromLevel } from "@/lib/pet-engine";
import { parseSpecies } from "@/lib/customize";
import { LEADERBOARD_SIZE } from "@/lib/pet-config";

// public on purpose: rank, pet name, species, owner username, happiness, level and cosmetic look
export async function GET() {
  try {
    const snap = await db().collection("pets").limit(500).get();
    const now = Date.now();
    const rows = snap.docs.map((d) => {
      const uid = d.id;
      const p = d.data();
      const stats = applyDecay(
        { hunger: p.hunger, energy: p.energy, happiness: p.happiness },
        (p.lastUpdatedAt as Timestamp).toMillis(),
        now,
      );
      const level = levelFromXp(p.experience ?? 0);
      return {
        uid,
        petName: p.petName as string,
        species: parseSpecies(p.species),
        stageName: stageFromLevel(level).name,
        happiness: Math.round(stats.happiness),
        level,
        bodyColor: (p.bodyColor as string) ?? "midnight",
        eyeColor: (p.eyeColor as string) ?? "cyan",
        accessory: (p.accessory as string) ?? "none",
      };
    });
    rows.sort((a, b) => b.happiness - a.happiness || b.level - a.level);
    const topRows = rows.slice(0, LEADERBOARD_SIZE);
    // owner display names are public usernames only, never emails
    const users = await Promise.all(topRows.map((r) => db().collection("users").doc(r.uid).get()));
    const top = topRows.map(({ uid, ...r }, i) => ({
      rank: i + 1,
      owner: (users[i].get("username") as string | undefined) ?? "robot_fan",
      ...r,
    }));
    return NextResponse.json(
      { leaderboard: top },
      { headers: { "Cache-Control": "public, s-maxage=10, stale-while-revalidate=30" } },
    );
  } catch (e) {
    if (e instanceof ConfigError) return NextResponse.json({ error: `Server isn't configured: ${e.message}` }, { status: 503 });
    console.error(e);
    return NextResponse.json({ error: "Could not load leaderboard" }, { status: 500 });
  }
}
