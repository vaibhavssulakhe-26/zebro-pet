import { NextResponse } from "next/server";
import { adminAuth, ConfigError } from "./firebase-admin";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function requireUid(req: Request): Promise<string> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new HttpError(401, "Sign in first");
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    return decoded.uid;
  } catch (e) {
    if (e instanceof ConfigError) throw new HttpError(503, `Server isn't configured: ${e.message}`);
    throw new HttpError(401, "Session expired, please sign in again");
  }
}

export function handleError(err: unknown) {
  if (err instanceof HttpError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof ConfigError) {
    return NextResponse.json({ error: `Server isn't configured: ${err.message}` }, { status: 503 });
  }
  console.error(err);
  return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
}
