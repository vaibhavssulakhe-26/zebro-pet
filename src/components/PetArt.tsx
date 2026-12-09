"use client";

import { eyeHex, speciesArt } from "@/lib/customize";
import { useSpriteOk } from "@/lib/use-sprite";

interface Props {
  species: string | null | undefined;
  eyeColor?: string;
  className?: string;
  fallback?: React.ReactNode; // shown when the art file is missing
  alt?: string;
}

// The official pet artwork with the owner's glow color as an aura.
export default function PetArt({ species, eyeColor = "cyan", className = "", fallback = null, alt = "" }: Props) {
  const ok = useSpriteOk(species);
  const src = speciesArt(species);
  if (!src || ok === false) return <>{fallback}</>;
  if (ok === null) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      draggable={false}
      className={`select-none object-contain ${className}`}
      style={{ filter: `drop-shadow(0 0 14px ${eyeHex(eyeColor)}88)` }}
    />
  );
}
