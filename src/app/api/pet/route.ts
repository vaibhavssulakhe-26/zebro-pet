import { NextResponse } from "next/server";
import { handleError, requireUid } from "@/lib/api-helpers";
import { getDecayedPet, recentActivities, toView } from "@/lib/pet-store";

export async function GET(req: Request) {
  try {
    const uid = await requireUid(req);
    const found = await getDecayedPet(uid);
    if (!found) return NextResponse.json({ pet: null });
    const activities = await recentActivities(uid);
    return NextResponse.json({ pet: toView(found.pet, found.now, activities) });
  } catch (e) {
    return handleError(e);
  }
}
