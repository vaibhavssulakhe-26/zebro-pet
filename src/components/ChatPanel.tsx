"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import type { ChatMsg } from "@/lib/use-pet-chat";

interface Props {
  petName: string;
  msgs: ChatMsg[];
  busy: boolean;
  error: string;
  onSend: (text: string) => void;
}

export default function ChatPanel({ petName, msgs, busy, error, onSend }: Props) {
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
          <p className="text-sm text-slate-400">
            Say hi, or give a command: &quot;come here&quot;, &quot;let&apos;s go for a walk&quot;, &quot;sit down&quot;, &quot;jump&quot;.
          </p>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <p
              className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                m.role === "user" ? "bg-violet/40 text-white" : "border border-neon/30 bg-neon/10 text-cyan-50"
              }`}
            >
              {m.content}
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
      {error && <p role="alert" className="mt-2 text-xs text-rose-300">{error}</p>}
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input className="field" value={text} onChange={(e) => setText(e.target.value)} maxLength={280} placeholder="Type a message" aria-label="Message" />
        <button className="btn btn-primary !px-4" disabled={busy || !text.trim()}>Send</button>
      </form>
    </section>
  );
}
