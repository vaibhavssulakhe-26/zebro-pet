"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api-client";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

export default function ChatPanel({ petName }: { petName: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [msgs, busy]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const message = text.trim();
    if (!message || busy) return;
    setText("");
    setError("");
    const history = msgs;
    setMsgs([...history, { role: "user", content: message }]);
    setBusy(true);
    try {
      const r = await api<{ reply: string }>("/api/chat", { method: "POST", json: { message, history } });
      setMsgs((m) => [...m, { role: "assistant", content: r.reply }]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="glass flex h-[420px] flex-col p-4" aria-label={`Chat with ${petName}`}>
      <h2 className="mb-3 font-semibold">Chat with {petName}</h2>
      <div className="flex-1 space-y-2 overflow-y-auto pr-1" aria-live="polite">
        {msgs.length === 0 && <p className="text-sm text-slate-400">Say hi. {petName} has feelings about how the day is going.</p>}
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
        {busy && <p className="mono text-xs text-slate-400">{petName} is thinking...</p>}
        <div ref={endRef} />
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-rose-300">{error}</p>}
      <form onSubmit={send} className="mt-3 flex gap-2">
        <input className="field" value={text} onChange={(e) => setText(e.target.value)} maxLength={280} placeholder="Type a message" aria-label="Message" />
        <button className="btn btn-primary !px-4" disabled={busy || !text.trim()}>Send</button>
      </form>
    </section>
  );
}
