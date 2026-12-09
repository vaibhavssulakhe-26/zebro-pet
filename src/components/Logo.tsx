"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function Logo() {
  const [custom, setCustom] = useState(false);

  useEffect(() => {
    const probe = new window.Image();
    probe.onload = () => setCustom(true);
    probe.src = "/images/logo.png";
  }, []);
  return (
    <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-lg">
      {custom ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/images/logo.png" alt="" width={32} height={32} className="h-8 w-8" />
      ) : (
        <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
          <rect x="4" y="8" width="24" height="18" rx="6" fill="#121833" stroke="#22D3EE" strokeWidth="1.5" />
          <circle cx="12" cy="17" r="2.5" fill="#22D3EE" />
          <circle cx="20" cy="17" r="2.5" fill="#22D3EE" />
          <line x1="16" y1="8" x2="16" y2="3" stroke="#7C3AED" strokeWidth="2" />
          <circle cx="16" cy="3" r="2" fill="#7C3AED" />
        </svg>
      )}
      <span>
        Tomo<span className="text-neon">GPT</span>chi
      </span>
    </Link>
  );
}
