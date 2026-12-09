"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Component, ReactNode, useEffect, useRef, useState } from "react";
import Creature from "@/components/creatures/Creature";
import { createCreatureState } from "@/lib/creature-state";

function webgl() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

class Guard extends Component<{ children: ReactNode; fallback: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  render() {
    return this.state.bad ? this.props.fallback : this.props.children;
  }
}

export const NoWebGL = ({ className = "" }: { className?: string }) => (
  <p className={`mono text-[10px] leading-tight text-slate-400 ${className}`} role="status">3D unavailable</p>
);

// Kept as a plain wrapper: every PetThumb owns a small canvas that only exists while it is on screen,
// so long lists never hold more than a handful of WebGL contexts.
export function ViewHost({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}

function LookAt() {
  useFrame(({ camera }) => camera.lookAt(0, 0.55, 0));
  return null;
}

function Spinner({ spin, mood, posture }: { spin: boolean; mood: string; posture: "stand" | "sit" }) {
  const state = useRef(createCreatureState());
  useFrame((_, dt) => {
    const s = state.current;
    if (spin) s.heading += dt * 0.5;
    s.posture = posture;
    s.mood = mood as never;
    s.glow = 1;
    s.look = null;
  });
  return <Creature species="panda" state={state} night={0.2} />;
}

// A live 3D panda in a box of the page: sits and slowly turns, or idles.
export function PetThumb({
  className = "",
  spin = true,
  mood = "happy",
  posture = "sit",
  label,
  zoom = 1,
}: {
  className?: string;
  spin?: boolean;
  mood?: "happy" | "hungry" | "tired" | "lonely" | "neutral" | "ecstatic";
  posture?: "stand" | "sit";
  label: string;
  zoom?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [ok, setOk] = useState<boolean | null>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => setOk(webgl()), []);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "120px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className={`relative ${className}`} role="img" aria-label={label}>
      {ok === false && <NoWebGL />}
      {ok && visible && (
        <Guard fallback={<NoWebGL />}>
          <Canvas
            dpr={[1, 1.5]}
            gl={{ antialias: true, alpha: true }}
            camera={{ position: [2.9 / zoom, 1.7 / zoom, 4.0 / zoom], fov: 32 }}
            style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
          >
            <LookAt />
            <ambientLight intensity={0.7} />
            <hemisphereLight args={["#bfe3ff", "#243044", 0.6]} />
            <directionalLight position={[3, 5, 4]} intensity={2.4} color="#fff1d6" />
            <directionalLight position={[-3, 2, -3]} intensity={0.8} color="#8b8cff" />
            <Spinner spin={spin} mood={mood} posture={posture} />
          </Canvas>
        </Guard>
      )}
    </div>
  );
}
