import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { db, adminAuth } from "@/lib/firebase-admin";
import { handleError, HttpError, requireUid } from "@/lib/api-helpers";

const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;

// Creates the users/{uid} doc right after sign-up. Safe to call twice.
export async function POST(req: Request) {
  try {
    const uid = await requireUid(req);
    const { username } = await req.json().catch(() => ({}));
    const ref = db().collection("users").doc(uid);
    const existing = await ref.get();
    if (existing.exists) return NextResponse.json({ username: existing.get("username") });

    if (typeof username !== "string" || !USERNAME_RE.test(username)) {
      throw new HttpError(400, "Username must be 3-20 letters, numbers or underscores");
    }
    const { email } = await adminAuth().getUser(uid);
    await ref.set({ email: email ?? "", username, createdAt: Timestamp.now() });
    return NextResponse.json({ username }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
