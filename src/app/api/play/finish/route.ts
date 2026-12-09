import { NextResponse } from "next/server";
import { handleError, requireUid } from "@/lib/api-helpers";
import { finishExplore } from "@/lib/pet-store";

export async function POST(req: Request) {
  try {
    const uid = await requireUid(req);
    const body = await req.json().catch(() => ({}));
    return NextResponse.json(await finishExplore(uid, body));
  } catch (e) {
    return handleError(e);
  }
}
