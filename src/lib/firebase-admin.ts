import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

export class ConfigError extends Error {}

function init() {
  if (getApps().length) return getApps()[0];
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new ConfigError("FIREBASE_SERVICE_ACCOUNT is not set on the server");
  let json;
  try {
    json = JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
  } catch {
    throw new ConfigError("FIREBASE_SERVICE_ACCOUNT is not valid base64-encoded JSON");
  }
  return initializeApp({ credential: cert(json) });
}

export const adminAuth = () => getAuth(init());
export const db = () => getFirestore(init());
