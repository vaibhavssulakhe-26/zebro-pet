"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { FormEvent, useEffect, useRef, useState } from "react";
import type { AuthReaction } from "./AuthScene";
import { friendlyAuthError, useAuth } from "@/lib/auth-context";
import { emailOk, passwordProblem, usernameOk } from "@/lib/validation";
import Navbar from "./Navbar";

const AuthScene = dynamic(() => import("./AuthScene"), { ssr: false });

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const { user, ready, login, signup } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const reaction = useRef<AuthReaction>({ type: "idle", id: 0 });
  const react = (type: AuthReaction["type"]) => (reaction.current = { type, id: reaction.current.id + 1 });

  useEffect(() => {
    if (ready && user && !busy) router.replace("/dashboard");
  }, [ready, user, busy, router]);

  const pwHint = isSignup && password ? passwordProblem(password) : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!emailOk(email)) return setError("Enter a valid email address");
    if (isSignup) {
      if (!usernameOk(username)) return setError("Username: 3-20 letters, numbers or underscores");
      const pw = passwordProblem(password);
      if (pw) return setError(pw);
    } else if (!password) {
      return setError("Enter your password");
    }
    setBusy(true);
    try {
      if (isSignup) await signup(email, password, username);
      else await login(email, password);
      react("success");
      setTimeout(() => router.replace("/dashboard"), 1100);
    } catch (err) {
      react("error");
      setError(friendlyAuthError(err));
      setBusy(false);
    }
  }

  // for judges: sign in with the seeded demo account
  async function demo() {
    setError("");
    setBusy(true);
    try {
      await login("demo@zebro.pet", "Demo@1234");
      react("success");
      setTimeout(() => router.replace("/dashboard"), 1100);
    } catch (err) {
      react("error");
      setError(friendlyAuthError(err));
      setBusy(false);
    }
  }

  return (
    <>
      <AuthScene reaction={reaction} />
      <Navbar />
      <main id="main" className="relative z-10 mx-auto mt-[34dvh] grid max-w-md px-4 pb-10 sm:ml-[8vw] sm:mr-auto sm:mt-0 sm:py-10">
        <form onSubmit={submit} className="glass space-y-4 bg-ink/65 p-6 backdrop-blur-md" noValidate>
          <h1 className="text-2xl font-bold">{isSignup ? "Create your account" : "Welcome back"}</h1>
          <p className="text-sm text-slate-300">
            {isSignup ? "One account, one robot friend." : "Your pet has been waiting for you."}
          </p>

          <label className="block text-sm">
            Email
            <input className="field mt-1" type="email" autoComplete="email" value={email} onChange={(e) => (setEmail(e.target.value), react("typing"))} required />
          </label>
          {isSignup && (
            <label className="block text-sm">
              Username
              <input className="field mt-1" autoComplete="username" value={username} onChange={(e) => (setUsername(e.target.value), react("typing"))} maxLength={20} required />
            </label>
          )}
          <label className="block text-sm">
            Password
            <input
              className="field mt-1"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => (setPassword(e.target.value), react("typing"))}
              aria-describedby="pw-help"
              required
            />
          </label>
          {isSignup && (
            <p id="pw-help" className={`mono text-xs ${pwHint ? "text-amber-300" : "text-slate-400"}`}>
              {pwHint ?? "8+ characters with upper, lower case and a number"}
            </p>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
              {error}
            </p>
          )}

          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? "One moment..." : isSignup ? "Sign up" : "Log in"}
          </button>
          {!isSignup && (
            <button type="button" className="btn btn-ghost w-full" onClick={demo} disabled={busy}>
              Use the demo login (for judges)
            </button>
          )}
          <p className="text-center text-sm text-slate-300">
            {isSignup ? "Already have an account? " : "New here? "}
            <Link href={isSignup ? "/login" : "/signup"} className="text-neon underline underline-offset-4">
              {isSignup ? "Log in" : "Create one"}
            </Link>
          </p>
        </form>
      </main>
    </>
  );
}
