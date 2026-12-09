"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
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
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const spokenReply = useRef(false);

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    setCanListen(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [msgs, busy]);

  const submit = useCallback(
    async (message: string) => {
    if (!message || busy) return;
    setText("");
    setError("");
    const history = msgs;
    setMsgs([...history, { role: "user", content: message }]);
    setBusy(true);
    try {
      const r = await api<{ reply: string }>("/api/chat", { method: "POST", json: { message, history } });
      setMsgs((m) => [...m, { role: "assistant", content: r.reply }]);
      if (spokenReply.current && "speechSynthesis" in window) {
        spokenReply.current = false;
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(r.reply));
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
    },
    [busy, msgs],
  );

  function send(e: FormEvent) {
    e.preventDefault();
    void submit(text.trim());
  }

  // speech-to-text happens in the browser; only the recognized text is sent to the API
  function listen() {
    const w = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
    const Rec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Rec) return;
    const rec = new Rec();
    rec.lang = "en-US";
    rec.onresult = (ev: any) => {
      spokenReply.current = true;
      void submit(String(ev.results[0][0].transcript).trim());
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => {
      setListening(false);
      setError("Couldn't hear that. Type your message instead.");
    };
    setListening(true);
    rec.start();
  }

  return (
    <section className="glass flex h-[420px] flex-col p-4" aria-label={`Chat with ${petName}`}>
      <h2 className="mb-3 font-semibold">Your pet wants to talk!</h2>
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
        {canListen && (
          <button type="button" className="btn btn-ghost !px-3" onClick={listen} disabled={busy || listening} aria-label="Speak to your pet">
            {listening ? "Listening..." : "Speak"}
          </button>
        )}
        <button className="btn btn-primary !px-4" disabled={busy || !text.trim()}>Send</button>
      </form>
    </section>
  );
}
