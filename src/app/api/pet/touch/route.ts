import { NextResponse } from "next/server";
import { handleError, HttpError, requireUid } from "@/lib/api-helpers";
import { touchPet } from "@/lib/pet-store";

export async function POST(req: Request) {
  try {
    const uid = await requireUid(req);
    const { kind } = await req.json().catch(() => ({}));
    if (kind !== "pet" && kind !== "flower") throw new HttpError(400, "Unknown touch");
    return NextResponse.json(await touchPet(uid, kind));
  } catch (e) {
    return handleError(e);
  }
}
