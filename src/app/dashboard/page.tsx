"use client";

import { AnimatePresence, motion } from "framer-motion";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Customizer from "@/components/Customizer";
import ChatPanel from "@/components/ChatPanel";
import PetArt from "@/components/PetArt";
import ProtectedPage from "@/components/ProtectedPage";
import type { JungleSignal } from "@/components/JungleScene";
import PetOverlay from "@/components/PetOverlay";
import type { WorldCommand } from "@/components/world/Brain";
import type { CameraMode } from "@/components/world/CameraRig";
import type { PetCommand } from "@/lib/pet-commands";
import { usePetChat } from "@/lib/use-pet-chat";
import { usePetVoice } from "@/lib/use-pet-voice";
import { SceneLoader } from "@/components/SceneShell";
import SenseControls from "@/components/SenseControls";
import StatBar from "@/components/StatBar";
import { glowLevel, Look } from "@/lib/customize";
import { api } from "@/lib/api-client";
import { useDaylight } from "@/lib/daylight";
import { sfx } from "@/lib/sound";
import SoundToggle from "@/components/SoundToggle";
import type { ActionResponse, Pet } from "@/lib/types";

const WorldScene = dynamic(() => import("@/components/WorldScene"), {
  ssr: false,
  loading: () => <SceneLoader label="Growing the forest" />,
});

const JungleScene = dynamic(() => import("@/components/JungleScene"), {
  ssr: false,
  loading: () => <SceneLoader />,
});

const POLL_MS = 30_000;

const MOOD_LABEL: Record<Pet["mood"], string> = {
  hungry: "Hungry",
  tired: "Sleepy",
  lonely: "Lonely",
  neutral: "Okay",
  happy: "Happy",
  ecstatic: "Ecstatic",
};

const ACTION_LABEL = { feed: "Fed", charge: "Charged", play: "Played", pet: "Petted" } as const;

function ago(ms: number | null) {
  if (!ms) return "never";
  const s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function Dashboard() {
  const router = useRouter();
  const [pet, setPet] = useState<Pet | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const [signal, setSignal] = useState<JungleSignal | null>(null);
  const [loadError, setLoadError] = useState("");
  const [draft, setDraft] = useState<Look | null>(null);
  const [saving, setSaving] = useState(false);
  const daylight = useDaylight();
  const sceneRef = useRef<HTMLDivElement>(null);
  const [evolved, setEvolved] = useState<string | null>(null);
  const lastStage = useRef<number | null>(null);
  const signalId = useRef(0);
  const [command, setCommand] = useState<WorldCommand | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>("follow");
  const [status, setStatus] = useState("resting");
  const [lastReply, setLastReply] = useState("");
  const cmdId = useRef(0);
  const [chatOpen, setChatOpen] = useState(false);
  const voiceRef = useRef<ReturnType<typeof usePetVoice> | null>(null);
  const sendRef = useRef<(t: string) => void>(() => {});

  const runCommand = useCallback((name: WorldCommand["name"]) => {
    setCommand({ name, id: ++cmdId.current });
  }, []);

  const chat = usePetChat({
    onCommand: (c: PetCommand) => runCommand(c),
    onReply: (t) => {
      setLastReply(t);
      sfx("voice");
      voiceRef.current?.speak(t);
    },
  });
  sendRef.current = chat.send;
  const species = pet ? ("panda" as const) : null;
  const voice = usePetVoice(species, (text) => sendRef.current(text));
  voiceRef.current = voice;
  const voicePhase = voice.listening ? "listening" : chat.busy ? "thinking" : voice.speaking ? "speaking" : "idle";

  useEffect(() => {
    if (!lastReply) return;
    const t = setTimeout(() => setLastReply(""), 9000);
    return () => clearTimeout(t);
  }, [lastReply]);

  useEffect(() => {
    if (!pet) return;
    if (lastStage.current !== null && pet.stage > lastStage.current) {
      setEvolved(pet.stageName);
      sfx("level");
      const t = setTimeout(() => setEvolved(null), 3600);
      lastStage.current = pet.stage;
      return () => clearTimeout(t);
    }
    lastStage.current = pet.stage;
  }, [pet]);

  const fire = useCallback((type: JungleSignal["type"]) => {
    setSignal({ type, id: ++signalId.current });
    const map: Record<string, WorldCommand["name"]> = { feed: "feed", charge: "charge", play: "playball", pet: "pet", levelup: "levelup", wake: "wave" };
    setCommand({ name: map[type], id: ++cmdId.current });
  }, []);

  const refresh = useCallback(async () => {
    try {
      const r = await api<{ pet: Pet | null }>("/api/pet");
      if (!r.pet) return router.replace("/hatch");
      setPet(r.pet);
      setLoadError("");
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, [router]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const act = useCallback(
    async (action: "feed" | "charge" | "play") => {
      if (busy) return;
      setBusy(action);
      try {
        const r = await api<ActionResponse>("/api/pet/action", { method: "POST", json: { action } });
        setPet(r.pet);
        if (r.ok) {
          fire(action);
          sfx(action === "play" ? "collect" : action);
          setToast({ text: `${r.message}  +${r.xpGained} XP`, ok: true });
          if (r.leveledUp) setTimeout(() => (fire("levelup"), sfx("level")), 1700);
        } else {
          setToast({ text: r.message, ok: false });
        }
      } catch (e) {
        setToast({ text: (e as Error).message, ok: false });
      } finally {
        setBusy(null);
      }
    },
    [busy, fire],
  );

  const saveLook = useCallback(async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const r = await api<{ pet: Pet }>("/api/pet/customize", { method: "PATCH", json: { look: draft } });
      setPet(r.pet);
      setDraft(null);
      setToast({ text: "Looking sharp!", ok: true });
    } catch (e) {
      setToast({ text: (e as Error).message, ok: false });
    } finally {
      setSaving(false);
    }
  }, [draft]);

  const touch = useCallback(
    async (kind: "pet" | "flower") => {
      try {
        const r = await api<ActionResponse>("/api/pet/touch", { method: "POST", json: { kind } });
        setPet(r.pet);
        if (r.ok) {
          if (kind === "pet") fire("pet");
          sfx(kind === "pet" ? "pet" : "collect");
          setToast({ text: `${r.message}  +${r.xpGained} XP`, ok: true });
          if (r.leveledUp) setTimeout(() => (fire("levelup"), sfx("level")), 900);
        } else {
          setToast({ text: r.message, ok: false });
        }
      } catch (e) {
        setToast({ text: (e as Error).message, ok: false });
      }
    },
    [fire],
  );

  // dropping a draggable item over the middle of the scene counts as "onto the pet"
  const dropOnPet = useCallback(
    (action: "feed" | "charge", point: { x: number; y: number }) => {
      const box = sceneRef.current?.getBoundingClientRect();
      if (!box) return;
      const x = point.x - window.scrollX;
      const y = point.y - window.scrollY;
      const nearPet = Math.abs(x - (box.left + box.width / 2)) < box.width * 0.22 && y > box.top + box.height * 0.1 && y < box.bottom - box.height * 0.1;
      if (nearPet) act(action);
      else setToast({ text: "Drop it right onto your pet!", ok: false });
    },
    [act],
  );

  const onVoice = useCallback(() => {
    fire("wake");
    setToast({ text: "I heard you!", ok: true });
  }, [fire]);

  if (!pet) {
    return (
      <p className="mono py-24 text-center text-sm text-slate-400" role="status">
        {loadError || "Waking up your pet..."}
      </p>
    );
  }

  const tooFull = pet.hunger >= 90;
  const actions = [
    { id: "feed", label: "Feed", hint: tooFull ? "Too full" : "+fullness" },
    { id: "charge", label: "Charge", hint: "+energy" },
    { id: "play", label: "Play", hint: "-energy, +happy" },
  ] as const;

  const hud = [
    { label: "Fullness", v: pet.hunger, c: "#22D3EE" },
    { label: "Energy", v: pet.energy, c: "#A78BFA" },
    { label: "Happy", v: pet.happiness, c: "#F472B6" },
    { label: "XP", v: Math.round((pet.xpIntoLevel / pet.xpPerLevel) * 100), c: "#FBBF24", text: `${pet.xpIntoLevel}/${pet.xpPerLevel}` },
  ];

  return (
    <div className="-mx-4 space-y-4 sm:mx-0">
      <div className="glass relative overflow-hidden !rounded-none sm:!rounded-3xl">
        <div ref={sceneRef} className="relative h-[78dvh] min-h-[540px] sm:h-[80dvh]">
            {species ? (
                  <>
                    <WorldScene
                      species={species}
                      look={draft ?? pet}
                      mood={pet.mood}
                      stage={pet.stage}
                      glow={glowLevel(pet.hunger, pet.energy, pet.happiness)}
                      daylight={daylight}
                      command={command}
                      voice={voicePhase}
                      mouth={voice.mouth}
                      cameraMode={cameraMode}
                      onPet={() => touch("pet")}
                      onBowl={() => act("feed")}
                      onStation={() => act("charge")}
                      onBall={() => act("play")}
                      onSwing={() => runCommand("swing")}
                      onStatus={setStatus}
                    />
                    <PetOverlay
                      petName={pet.petName}
                      status={status}
                      listening={voice.listening}
                      speaking={voice.speaking}
                      thinking={chat.busy}
                      level={voice.level}
                      voiceOn={voice.voiceOn}
                      sttOk={voice.sttOk}
                      voiceError={voice.error}
                      cameraMode={cameraMode}
                      lastReply={lastReply}
                      onMic={() => (voice.listening ? voice.stop() : voice.start())}
                      onVoiceToggle={() => {
                        if (voice.voiceOn) voice.stopSpeaking();
                        voice.setVoiceOn(!voice.voiceOn);
                      }}
                      onCamera={() => setCameraMode((m) => (m === "follow" ? "free" : "follow"))}
                      onCommand={(c) => runCommand(c)}
                      onSend={chat.send}
                    />
                  </>
                ) : (
                  <JungleScene
                    species={pet.species}
                    look={draft ?? pet}
                    mood={pet.mood}
                    stage={pet.stage}
                    glow={glowLevel(pet.hunger, pet.energy, pet.happiness)}
                    daylight={daylight}
                    signal={signal}
                    onPet={() => touch("pet")}
                    onBowl={() => act("feed")}
                    onStation={() => act("charge")}
                    onBall={() => act("play")}
                    onFlower={() => touch("flower")}
                  />
                )}
    
          {/* game-style HUD */}
          <div className="pointer-events-none absolute left-3 top-3 w-[min(19rem,calc(100%-9rem))] space-y-2 sm:w-72">
            <div className="flex items-center gap-2 rounded-2xl border border-neon/30 bg-ink/70 p-2 backdrop-blur">
              <PetArt species={pet.species} eyeColor={pet.eyeColor} className="h-9 w-9" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold leading-tight">{pet.petName}</p>
                <p className="mono truncate text-[10px] text-slate-300">Lv {pet.level} · {pet.stageName} · {MOOD_LABEL[pet.mood]}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {hud.map((h) => (
                <div key={h.label} className="rounded-xl border border-white/15 bg-ink/70 px-2 py-1.5 backdrop-blur" role="progressbar" aria-label={h.label} aria-valuenow={h.v} aria-valuemin={0} aria-valuemax={100}>
                  <div className="mono flex justify-between text-[10px] text-slate-300">
                    <span>{h.label}</span>
                    <span className={h.v < 30 && h.label !== "XP" ? "text-rose-300" : ""}>{h.text ?? h.v}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${h.v}%`, background: h.c, boxShadow: `0 0 8px ${h.c}` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            className="btn btn-primary absolute bottom-[8.5rem] right-3 !min-h-[40px] !px-4 text-sm sm:bottom-[9.5rem]"
            onClick={() => setChatOpen((o) => !o)}
            aria-expanded={chatOpen}
          >
            {chatOpen ? "Close chat" : "Chat"}
          </button>

          <AnimatePresence>
            {chatOpen && (
              <motion.div
                key="chat"
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", stiffness: 220, damping: 28 }}
                className="absolute inset-x-0 bottom-0 z-20 max-h-[75%] bg-ink/90 p-3 backdrop-blur-md sm:left-auto sm:right-3 sm:w-[26rem] sm:rounded-t-2xl"
              >
                <ChatPanel petName={pet.petName} msgs={chat.msgs} busy={chat.busy} error={chat.error} onSend={chat.send} />
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
              {evolved && (
                <motion.div
                  key="evolve"
                  role="status"
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="pointer-events-none absolute inset-0 grid place-items-center bg-gradient-to-b from-violet/40 to-transparent text-center"
                >
                  <div>
                    <p className="mono text-xs uppercase tracking-[0.3em] text-neon">Evolution</p>
                    <p className="text-4xl font-bold sm:text-5xl">{pet.petName} became {evolved}!</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            <AnimatePresence>
              {toast && (
                <motion.p
                  key={toast.text}
                  role="status"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={`absolute inset-x-4 bottom-4 rounded-xl border px-4 py-2 text-center text-sm backdrop-blur ${
                    toast.ok ? "border-neon/50 bg-ink/80 text-cyan-100" : "border-amber-300/50 bg-ink/80 text-amber-100"
                  }`}
                >
                  {toast.text}
                </motion.p>
              )}
            </AnimatePresence>
        </div>
      </div>

        <div className="grid grid-cols-3 gap-3">
          {actions.map((a) => (
            <button key={a.id} className="btn btn-primary flex-col !gap-0 !py-3" disabled={!!busy} onClick={() => act(a.id)}>
              <span>{busy === a.id ? "..." : a.label}</span>
              <span className="mono text-[10px] font-normal opacity-70">{a.hint}</span>
            </button>
          ))}
        </div>


      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
        <div className="glass flex items-center justify-between gap-3 p-3 text-sm">
            <p className="text-slate-300">
              Drag onto {pet.petName}:
            </p>
            <div className="flex gap-3">
              {([
                ["feed", "Food", "#86efac"],
                ["charge", "Battery", "#fde047"],
              ] as const).map(([id, label, color]) => (
                <motion.div
                  key={id}
                  drag
                  dragSnapToOrigin
                  dragElastic={0.2}
                  whileDrag={{ scale: 1.2, zIndex: 40 }}
                  onDragEnd={(_, info) => dropOnPet(id, info.point)}
                  className="mono flex h-11 cursor-grab touch-none items-center rounded-xl border px-3 text-xs active:cursor-grabbing"
                  style={{ borderColor: color, color }}
                  role="img"
                  aria-label={`${label} (drag onto the pet, or use the ${label === "Food" ? "Feed" : "Charge"} button)`}
                >
                  {label}
                </motion.div>
              ))}
            </div>
          </div>
  
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-ghost !min-h-[40px] text-sm" onClick={() => touch("pet")}>Pet {pet.petName}</button>
            <button className="btn btn-ghost !min-h-[40px] text-sm" onClick={() => touch("flower")}>Pick a glowing flower</button>
            <SoundToggle />
          </div>
  
          <div className="glass p-4">
            {draft ? (
              <div className="space-y-4">
                <h2 className="text-sm font-semibold">Customize {pet.petName}</h2>
                <Customizer look={draft} onLook={setDraft} />
                <div className="flex gap-2">
                  <button className="btn btn-primary" onClick={saveLook} disabled={saving}>{saving ? "Saving..." : "Save look"}</button>
                  <button className="btn btn-ghost" onClick={() => setDraft(null)} disabled={saving}>Cancel</button>
                </div>
              </div>
            ) : (
              <button
                className="btn btn-ghost w-full"
                onClick={() => setDraft({ bodyColor: pet.bodyColor, eyeColor: pet.eyeColor, accessory: pet.accessory })}
              >
                Customize
              </button>
            )}
          </div>
  
          <SenseControls onShake={() => act("play")} onVoice={onVoice} />
          </div>
        <div className="space-y-4">
        <div className="glass p-5">
            <h2 className="mb-2 text-sm font-semibold">Recent activity</h2>
            {pet.activities.length === 0 ? (
              <p className="text-sm text-slate-400">Nothing yet. Try feeding {pet.petName}.</p>
            ) : (
              <ul className="mono space-y-1 text-xs text-slate-300">
                {pet.activities.slice(0, 6).map((a) => (
                  <li key={a.id} className="flex justify-between">
                    <span>{ACTION_LABEL[a.actionType] ?? a.actionType}</span>
                    <span className="text-slate-500">{ago(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          </div>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <ProtectedPage>
      <Dashboard />
    </ProtectedPage>
  );
}
