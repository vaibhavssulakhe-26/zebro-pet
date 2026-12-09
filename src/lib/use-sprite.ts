"use client";

import { useEffect, useState } from "react";
import { speciesArt } from "./customize";

// null = still checking, false = art missing, true = ready
const known = new Map<string, boolean>();

export function useSpriteOk(species: string | null | undefined): boolean | null {
  const src = speciesArt(species);
  const [ok, setOk] = useState<boolean | null>(src ? (known.get(src) ?? null) : false);

  useEffect(() => {
    if (!src) return setOk(false);
    if (known.has(src)) return setOk(known.get(src)!);
    const img = new window.Image();
    img.onload = () => {
      known.set(src, true);
      setOk(true);
    };
    img.onerror = () => {
      known.set(src, false);
      setOk(false);
    };
    img.src = src;
  }, [src]);

  return src ? ok : false;
}
