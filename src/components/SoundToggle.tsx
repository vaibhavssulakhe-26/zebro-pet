"use client";

import { setMuted, useMuted } from "@/lib/sound";

export default function SoundToggle({ className = "" }: { className?: string }) {
  const muted = useMuted();
  return (
    <button
      type="button"
      className={`btn btn-ghost !min-h-[40px] text-sm ${className}`}
      aria-pressed={!muted}
      onClick={() => setMuted(!muted)}
    >
      {muted ? "Sound: off" : "Sound: on"}
    </button>
  );
}
