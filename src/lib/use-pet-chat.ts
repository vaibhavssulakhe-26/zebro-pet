"use client";

import { useCallback, useRef, useState } from "react";
import { api } from "./api-client";
import { parseCommand, PetCommand } from "./pet-commands";

export interface ChatMsg {
  role: "user" | "assistant";
  content: string;
  source?: "ai" | "fallback";
}

interface Opts {
  onCommand: (c: PetCommand) => void;
  onReply: (text: string) => void; // spoken aloud by the caller when voice is on
}

// One chat engine shared by the floating panel and the side chat. Clear spoken/typed commands
// run instantly through the local parser; otherwise the model may attach one whitelisted action.
export function usePetChat({ onCommand, onReply }: Opts) {
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const msgsRef = useRef<ChatMsg[]>([]);
  const lastText = useRef("");
  msgsRef.current = msgs;
  const cb = useRef({ onCommand, onReply });
  cb.current = { onCommand, onReply };

  const send = useCallback(async (raw: string) => {
    const message = raw.trim();
    if (!message) return;
    setError("");
    lastText.current = message;
    const history = msgsRef.current;
    setMsgs([...history, { role: "user", content: message }]);

    const local = parseCommand(message);
    if (local) cb.current.onCommand(local);

    setBusy(true);
    try {
      const r = await api<{ reply: string; action: PetCommand | null; source: "ai" | "fallback" }>("/api/chat", {
        method: "POST",
        json: { message, history },
      });
      setMsgs((m) => [...m, { role: "assistant", content: r.reply, source: r.source }]);
      if (!local && r.action) cb.current.onCommand(r.action);
      cb.current.onReply(r.reply);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  // resend the last message after a failure without duplicating it in the transcript
  const retry = useCallback(() => {
    const t = lastText.current;
    if (!t) return;
    setMsgs((m) => (m[m.length - 1]?.role === "user" && m[m.length - 1].content === t ? m.slice(0, -1) : m));
    setTimeout(() => void send(t), 0);
  }, [send]);

  return { msgs, busy, error, send, retry };
}
