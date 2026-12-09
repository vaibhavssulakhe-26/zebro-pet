"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import Logo from "./Logo";

export default function Navbar() {
  const { user, ready, logout } = useAuth();
  const router = useRouter();

  const links = [
    { href: "/dashboard", label: "My Pet" },
    { href: "/play", label: "Explore" },
    { href: "/leaderboard", label: "Leaderboard" },
    { href: "/profile", label: "Profile" },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-white/5 bg-ink/70 backdrop-blur-md">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3" aria-label="Main">
        <Logo />
        <div className="flex items-center gap-1 sm:gap-3 text-sm">
          {user && (
            <div className="hidden sm:flex gap-1">
              {links.map((l) => (
                <Link key={l.href} href={l.href} className="rounded-lg px-3 py-2 text-slate-300 hover:text-neon">
                  {l.label}
                </Link>
              ))}
            </div>
          )}
          {!ready ? null : user ? (
            <button
              className="btn btn-ghost !min-h-[40px] !px-3"
              onClick={async () => {
                // the pet waves goodbye first (the dashboard listens for this)
                window.dispatchEvent(new Event("zebro:farewell"));
                await new Promise((r) => setTimeout(r, window.location.pathname === "/dashboard" ? 1900 : 0));
                sessionStorage.setItem("zebro:bye", "1");
                await logout();
                router.replace("/");
              }}
            >
              Log out
            </button>
          ) : (
            <>
              <Link href="/login" className="whitespace-nowrap rounded-lg px-3 py-2 text-slate-200 hover:text-neon">Log in</Link>
              <Link href="/signup" className="btn btn-primary whitespace-nowrap !min-h-[40px] !px-4">Sign up</Link>
            </>
          )}
        </div>
      </nav>
      {user && (
        <div className="flex justify-around border-t border-white/5 text-xs sm:hidden">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="flex-1 py-2.5 text-center text-slate-300">
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
