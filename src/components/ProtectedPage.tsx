"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import Navbar from "./Navbar";

export default function ProtectedPage({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) {
      // after an explicit log out go to the landing page, otherwise ask for a login
      const bye = sessionStorage.getItem("zebro:bye") === "1";
      sessionStorage.removeItem("zebro:bye");
      router.replace(bye ? "/" : "/login");
    }
  }, [ready, user, router]);

  return (
    <>
      <Navbar />
      <main id="main" className="mx-auto max-w-6xl px-4 py-6">
        {ready && user ? (
          children
        ) : (
          <p className="mono py-24 text-center text-sm text-slate-400" role="status">
            Checking your session...
          </p>
        )}
      </main>
    </>
  );
}
