"use client";

import { FormEvent, useState } from "react";
import type { PetCommand } from "@/lib/pet-commands";
import type { CameraMode } from "./world/CameraRig";

interface Props {
  petName: string;
  status: string;
  listening: boolean;
  speaking: boolean;
  thinking: boolean;
  level: number;
  voiceOn: boolean;
  sttOk: boolean;
  voiceError: string;
  cameraMode: CameraMode;
  lastReply: string;
  onMic: () => void;
  onVoiceToggle: () => void;
  onCamera: () => void;
  onCommand: (c: PetCommand) => void;
  onSend: (text: string) => void;
}

const CHIPS: [PetCommand, string][] = [
  ["follow", "Follow me"],
  ["stop", "Stop"],
  ["walk", "Explore"],
  ["come", "Come here"],
  ["sit", "Sit"],
  ["jump", "Jump"],
];

// Minimal floating controls along the bottom of the scene.
export default function PetOverlay(p: Props) {
  const [text, setText] = useState("");
  const state = p.listening ? "Listening..." : p.thinking ? "Thinking..." : p.speaking ? "Speaking..." : p.status;

  function submit(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText("");
    p.onSend(t);
  }

  return (
    <>
      <div className="absolute right-3 top-3 flex flex-col items-end gap-2 sm:flex-row">
        <button className="btn btn-ghost !min-h-[36px] !bg-ink/70 !px-3 text-xs backdrop-blur" onClick={p.onVoiceToggle} aria-pressed={p.voiceOn}>
          Voice {p.voiceOn ? "on" : "off"}
        </button>
        <button className="btn btn-ghost !min-h-[36px] !bg-ink/70 !px-3 text-xs backdrop-blur" onClick={p.onCamera} aria-pressed={p.cameraMode === "free"}>
          {p.cameraMode === "free" ? "Free-look" : "Follow cam"}
        </button>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2 p-3">
        {p.lastReply && (
          <p className="pointer-events-auto mx-auto max-w-md rounded-2xl border border-neon/40 bg-ink/75 px-4 py-2 text-center text-sm text-cyan-50 backdrop-blur" role="status">
            {p.lastReply}
          </p>
        )}
        <div className="pointer-events-auto mx-auto flex max-w-full gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {CHIPS.map(([cmd, label]) => (
            <button key={cmd} className="btn btn-ghost !min-h-[34px] shrink-0 !bg-ink/70 !px-3 text-xs backdrop-blur" onClick={() => p.onCommand(cmd)}>
              {label}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="pointer-events-auto mx-auto flex w-full max-w-xl items-center gap-2 rounded-2xl border border-white/15 bg-ink/70 p-2 backdrop-blur">
          <button
            type="button"
            onClick={p.onMic}
            disabled={!p.sttOk}
            aria-pressed={p.listening}
            aria-label={p.listening ? "Stop listening" : "Talk to your pet"}
            title={p.sttOk ? "Talk to your pet" : "Voice input isn't supported in this browser"}
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border ${p.listening ? "border-rose-400 bg-rose-500/20" : "border-neon/50 bg-neon/10"} disabled:opacity-40`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
          </button>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex h-4 items-end gap-0.5" aria-hidden>
              {Array.from({ length: 22 }, (_, i) => {
                const wave = p.listening ? p.level * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.7 + p.level * 9))) : p.speaking ? 0.3 + 0.4 * Math.abs(Math.sin(i * 1.3)) : 0.08;
                return <span key={i} className={`w-1 rounded-full ${p.listening ? "bg-rose-300" : p.speaking ? "bg-neon" : "bg-white/20"}`} style={{ height: `${Math.max(12, wave * 100)}%`, transition: "height 80ms" }} />;
              })}
            </div>
            <input
              className="field !min-h-[34px] !py-1 text-sm"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={280}
              placeholder={`Talk to ${p.petName}...`}
              aria-label="Message"
            />
          </div>
          <button className="btn btn-primary !min-h-[40px] !px-3 text-sm" disabled={!text.trim()}>Send</button>
        </form>
        <p className="pointer-events-none text-center text-[11px] text-slate-200/90" role="status">
          <span className="mono rounded-full bg-ink/70 px-2 py-0.5">{p.petName}: {state}</span>
          {p.voiceError && <span className="ml-2 text-rose-300">{p.voiceError}</span>}
        </p>
      </div>
    </>
  );
}
