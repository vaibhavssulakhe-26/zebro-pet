import { NextResponse } from "next/server";
import { handleError, requireUid } from "@/lib/api-helpers";
import { startExplore } from "@/lib/pet-store";

export async function POST(req: Request) {
  try {
    const uid = await requireUid(req);
    return NextResponse.json(await startExplore(uid));
  } catch (e) {
    return handleError(e);
  }
}
