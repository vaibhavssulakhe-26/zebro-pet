"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { friendlyAuthError, useAuth } from "@/lib/auth-context";
import { emailOk, passwordProblem, usernameOk } from "@/lib/validation";
import Navbar from "./Navbar";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const { user, ready, login, signup } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
      router.replace("/dashboard");
    } catch (err) {
      setError(friendlyAuthError(err));
      setBusy(false);
    }
  }

  return (
    <>
      <Navbar />
      <main id="main" className="mx-auto grid max-w-md px-4 py-10">
        <form onSubmit={submit} className="glass space-y-4 p-6" noValidate>
          <h1 className="text-2xl font-bold">{isSignup ? "Create your account" : "Welcome back"}</h1>
          <p className="text-sm text-slate-300">
            {isSignup ? "One account, one robot friend." : "Your pet has been waiting for you."}
          </p>

          <label className="block text-sm">
            Email
            <input className="field mt-1" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          {isSignup && (
            <label className="block text-sm">
              Username
              <input className="field mt-1" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={20} required />
            </label>
          )}
          <label className="block text-sm">
            Password
            <input
              className="field mt-1"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
