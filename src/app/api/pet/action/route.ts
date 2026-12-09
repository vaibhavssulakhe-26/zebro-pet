import { NextResponse } from "next/server";
import { handleError, HttpError, requireUid } from "@/lib/api-helpers";
import { careAction } from "@/lib/pet-store";
import type { ActionType } from "@/lib/pet-config";

const VALID: ActionType[] = ["feed", "charge", "play"];

export async function POST(req: Request) {
  try {
    const uid = await requireUid(req);
    const { action } = await req.json().catch(() => ({}));
    if (!VALID.includes(action)) throw new HttpError(400, "Unknown action");

    const r = await careAction(uid, action);
    return NextResponse.json({
      ok: r.ok,
      message: r.message,
      xpGained: r.ok ? r.xpGained : 0,
      leveledUp: r.ok ? r.leveledUp : false,
      pet: r.view,
    });
  } catch (e) {
    return handleError(e);
  }
}
