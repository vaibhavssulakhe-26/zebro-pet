"use client";

import { useCallback, useRef, useState } from "react";
import { api } from "./api-client";
import { parseCommand, PetCommand } from "./pet-commands";

export interface ChatMsg {
  role: "user" | "assistant";
  content: string;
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
  msgsRef.current = msgs;
  const cb = useRef({ onCommand, onReply });
  cb.current = { onCommand, onReply };

  const send = useCallback(async (raw: string) => {
    const message = raw.trim();
    if (!message) return;
    setError("");
    const history = msgsRef.current;
    setMsgs([...history, { role: "user", content: message }]);

    const local = parseCommand(message);
    if (local) cb.current.onCommand(local);

    setBusy(true);
    try {
      const r = await api<{ reply: string; action: PetCommand | null }>("/api/chat", {
        method: "POST",
        json: { message, history },
      });
      setMsgs((m) => [...m, { role: "assistant", content: r.reply }]);
      if (!local && r.action) cb.current.onCommand(r.action);
      cb.current.onReply(r.reply);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  return { msgs, busy, error, send };
}
