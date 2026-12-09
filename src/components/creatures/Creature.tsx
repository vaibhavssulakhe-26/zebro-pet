"use client";

import { Sparkles } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Component, ReactNode, Suspense, useEffect, useRef, useState } from "react";
import type * as THREE from "three";
import type { CreatureState } from "@/lib/creature-state";
import GltfPanda, { PANDA_GLB } from "./GltfPanda";
import Panda from "./Panda";

interface Props {
  species: "panda";
  state: React.RefObject<CreatureState>;
  night: number;
  calm?: boolean;
  onClick?: () => void;
  getGroundY?: (x: number, z: number) => number;
}

class Guard extends Component<{ fallback: ReactNode; children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  componentDidCatch(e: unknown) {
    console.warn("panda.glb failed to load, using the built-in panda", e);
    window.dispatchEvent(new CustomEvent("zebro:model-failed"));
  }
  render() {
    return this.state.bad ? this.props.fallback : this.props.children;
  }
}

let modelProbe: Promise<boolean> | null = null;
function hasModel() {
  modelProbe ??= fetch(PANDA_GLB, { method: "HEAD" }).then((r) => r.ok && !(r.headers.get("content-type") ?? "").includes("text/html")).catch(() => false);
  return modelProbe;
}

// Sparkles while the pet is happy.
function HappyFx({ state, calm }: { state: React.RefObject<CreatureState>; calm?: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const s = state.current!;
    if (!g.current) return;
    g.current.position.set(s.pos.x, s.pos.y + 0.7, s.pos.z);
    g.current.visible = !calm && (s.mood === "happy" || s.mood === "ecstatic");
  });
  return (
    <group ref={g}>
      <Sparkles count={18} scale={[1.8, 1.6, 1.8]} size={4} speed={0.5} color="#fff3b0" />
    </group>
  );
}

export default function Creature({ species, ...rest }: Props) {
  void species;
  const [glb, setGlb] = useState(false);
  useEffect(() => {
    let alive = true;
    hasModel().then((ok) => alive && setGlb(ok));
    return () => {
      alive = false;
    };
  }, []);
  const procedural = <Panda {...rest} />;
  return (
    <>
      {glb ? (
        <Guard fallback={procedural}>
          <Suspense fallback={procedural}>
            <GltfPanda state={rest.state} getGroundY={rest.getGroundY} />
          </Suspense>
        </Guard>
      ) : (
        procedural
      )}
      <HappyFx state={rest.state} calm={rest.calm} />
    </>
  );
}
