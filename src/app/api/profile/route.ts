import { NextResponse } from "next/server";
import { db } from "@/lib/firebase-admin";
import { handleError, HttpError, requireUid } from "@/lib/api-helpers";
import { countActions, getDecayedPet, recentActivities, toView } from "@/lib/pet-store";
import { achievementsFor } from "@/lib/achievements";

export async function GET(req: Request) {
  try {
    const uid = await requireUid(req);
    const userSnap = await db().collection("users").doc(uid).get();
    if (!userSnap.exists) throw new HttpError(404, "Profile not found");

    const found = await getDecayedPet(uid);
    const counts = await countActions(uid);
    const history = await recentActivities(uid, 12);
    const view = found ? toView(found.pet, found.now) : null;

    return NextResponse.json({
      username: userSnap.get("username"),
      memberSince: userSnap.get("createdAt").toMillis(),
      pet: view && {
        petName: view.petName,
        level: view.level,
        stageName: view.stageName,
        personality: view.personality,
      },
      totalActions: counts.total,
      history,
      achievements: achievementsFor({
        ...counts,
        level: view?.level ?? 1,
        ageMs: view ? Date.now() - view.createdAt : 0,
      }),
    });
  } catch (e) {
    return handleError(e);
  }
}
