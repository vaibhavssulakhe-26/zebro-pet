"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import type { ChatMsg } from "@/lib/use-pet-chat";

interface Props {
  petName: string;
  msgs: ChatMsg[];
  busy: boolean;
  error: string;
  onSend: (text: string) => void;
  onRetry?: () => void;
}

export default function ChatPanel({ petName, msgs, busy, error, onSend, onRetry }: Props) {
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [msgs, busy]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setText("");
    onSend(t);
  }

  return (
    <section className="glass flex h-[min(420px,58dvh)] flex-col p-4" aria-label={`Chat with ${petName}`}>
      <h2 className="mb-3 font-semibold">Your pet wants to talk!</h2>
      <div className="flex-1 space-y-2 overflow-y-auto pr-1" aria-live="polite">
        {msgs.length === 0 && (
          <div>
            <p className="text-sm text-slate-400">Say hi, or give a command.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {["How are you?", "Come here", "Let's go for a walk", "Are you hungry?", "Sit down", "Let's play"].map((q) => (
                <button key={q} className="rounded-full border border-neon/40 px-3 py-1.5 text-xs text-neon hover:bg-neon/10" onClick={() => onSend(q)} disabled={busy}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <p
              className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                m.role === "user" ? "bg-violet/40 text-white" : "border border-neon/30 bg-neon/10 text-cyan-50"
              }`}
            >
              {m.content}
              {m.role === "assistant" && m.source === "fallback" && <span className="mono mt-1 block text-[10px] text-amber-200/80">offline reply (AI unavailable)</span>}
            </p>
          </div>
        ))}
        {busy && (
          <p className="mono flex items-center gap-1 text-xs text-slate-400" aria-label={`${petName} is thinking`}>
            <span className="inline-flex gap-1">
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-neon motion-reduce:animate-none" style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
            </span>
            {petName} is thinking
          </p>
        )}
        <div ref={endRef} />
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-rose-300">
          {error}
          {onRetry && <button className="ml-2 underline" onClick={onRetry}>Retry</button>}
        </p>
      )}
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input className="field" value={text} onChange={(e) => setText(e.target.value)} maxLength={280} placeholder="Type a message" aria-label="Message" />
        <button className="btn btn-primary !px-4" disabled={busy || !text.trim()}>Send</button>
      </form>
    </section>
  );
}
