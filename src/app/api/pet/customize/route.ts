import { NextResponse } from "next/server";
import { handleError, requireUid } from "@/lib/api-helpers";
import { customizePet, getDecayedPet, recentActivities, toView } from "@/lib/pet-store";

export async function PATCH(req: Request) {
  try {
    const uid = await requireUid(req);
    const body = await req.json().catch(() => ({}));
    await customizePet(uid, body.look);
    const found = await getDecayedPet(uid);
    const activities = await recentActivities(uid);
    return NextResponse.json({ pet: toView(found!.pet, found!.now, activities) });
  } catch (e) {
    return handleError(e);
  }
}
