import { NextResponse } from "next/server";
import { handleError, requireUid } from "@/lib/api-helpers";
import { getDecayedPet, hatchPet, toView } from "@/lib/pet-store";

export async function POST(req: Request) {
  try {
    const uid = await requireUid(req);
    const { petName } = await req.json().catch(() => ({}));
    await hatchPet(uid, String(petName ?? ""));
    const found = await getDecayedPet(uid);
    return NextResponse.json({ pet: toView(found!.pet, found!.now) }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
