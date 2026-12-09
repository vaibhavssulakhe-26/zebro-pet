"use client";

import { setMuted, setVolume, useMuted, useVolume } from "@/lib/sound";

export default function SoundToggle({ className = "" }: { className?: string }) {
  const muted = useMuted();
  const volume = useVolume();
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <button type="button" className="btn btn-ghost !min-h-[40px] text-sm" aria-pressed={!muted} onClick={() => setMuted(!muted)}>
        {muted ? "Sound: off" : "Sound: on"}
      </button>
      {!muted && (
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          aria-label="Volume"
          className="h-2 w-24 accent-cyan-400"
        />
      )}
    </div>
  );
}
