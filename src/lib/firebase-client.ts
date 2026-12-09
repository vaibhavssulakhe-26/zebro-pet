import { getApp, getApps, initializeApp } from "firebase/app";
import { Auth, getAuth } from "firebase/auth";

let cached: Auth | null = null;

// Created on first use. Throws if the config is missing/invalid; callers handle it.
export function getClientAuth(): Auth {
  if (cached) return cached;
  const config = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };
  cached = getAuth(getApps().length ? getApp() : initializeApp(config));
  return cached;
}
