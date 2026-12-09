"use client";

import { Sparkles } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useReducedMotion } from "framer-motion";
import { createCreatureState } from "@/lib/creature-state";
import Creature from "./creatures/Creature";
import ModelWarning from "./ModelWarning";
import { makePalette } from "./jungle/palette";
import SceneFallback from "./SceneFallback";
import SceneShell from "./SceneShell";
import Sky from "./world/Sky";
import SceneEnv from "./world/SceneEnv";
import { FireflyCloud } from "./world/Vegetation";

export type HatchPhase = "idle" | "hatching" | "done";

export const HATCH_MS = 3600; // time until the panda is fully revealed

function eggProfile() {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 28; i++) {
    const t = (i / 28) * Math.PI;
    const x = 0.62 * Math.sin(t) * (1 - 0.15 * Math.cos(t));
    const y = 0.85 * Math.cos(t);
    pts.push(new THREE.Vector2(Math.max(x, 0.001), y));
  }
  return pts.reverse();
}

const CRACKS = [
  { at: 0.25, pos: [0.1, 0.35, 0.58], rot: 0.5, len: 0.35 },
  { at: 0.45, pos: [-0.12, 0.05, 0.62], rot: -0.7, len: 0.4 },
  { at: 0.65, pos: [0.14, -0.2, 0.6], rot: 0.9, len: 0.38 },
  { at: 0.85, pos: [-0.05, 0.6, 0.45], rot: -0.3, len: 0.3 },
] as const;

function Egg({ phase, calm }: { phase: HatchPhase; calm: boolean }) {
  const group = useRef<THREE.Group>(null);
  const top = useRef<THREE.Group>(null);
  const bottom = useRef<THREE.Group>(null);
  const crackRefs = useRef<(THREE.Mesh | null)[]>([]);
  const robotWrap = useRef<THREE.Group>(null);
  const flash = useRef<THREE.PointLight>(null);
  const started = useRef(-1);
  const pandaState = useRef(createCreatureState());
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (phase !== "hatching") return;
    const t = setTimeout(() => setRevealed(true), HATCH_MS * 0.6);
    return () => clearTimeout(t);
  }, [phase]);

  const geo = useMemo(() => {
    const pts = eggProfile();
    return [new THREE.LatheGeometry(pts, 32, 0, Math.PI), new THREE.LatheGeometry(pts, 32, Math.PI, Math.PI)];
  }, []);
  const mat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#4a3aa8",
        emissive: "#7C3AED",
        emissiveIntensity: 0.6,
        metalness: 0.25,
        roughness: 0.18,
        clearcoat: 1,
        clearcoatRoughness: 0.12,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const crackMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#a5f3fc", toneMapped: false }),
    [],
  );
  useEffect(
    () => () => {
      geo.forEach((g) => g.dispose());
      mat.dispose();
      crackMat.dispose();
    },
    [geo, mat, crackMat],
  );

  useEffect(() => {
    if (phase === "hatching") started.current = -2; // picked up on next frame
  }, [phase]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const g = group.current;
    if (!g) return;
    if (started.current === -2) started.current = t;
    const p = started.current >= 0 ? (t - started.current) / (HATCH_MS / 1000) : -1;

    if (p < 0) {
      // waiting: slow wobble, pulsing glow
      g.rotation.z = calm ? 0 : Math.sin(t * 1.4) * 0.05;
      g.position.y = calm ? 0 : Math.sin(t * 1.8) * 0.06;
      mat.emissiveIntensity = 0.5 + Math.sin(t * 2.4) * 0.2;
    } else if (p < 0.6) {
      const k = p / 0.6;
      g.rotation.z = Math.sin(t * (18 + k * 20)) * (0.05 + k * 0.16);
      g.position.y = 0;
      mat.emissiveIntensity = 0.6 + k * 2.2;
    }

    crackRefs.current.forEach((m, i) => {
      if (m) m.visible = p >= 0 && p >= CRACKS[i].at * 0.6;
    });

    const open = Math.min(1, Math.max(0, (p - 0.6) / 0.25)); // shell splits
    if (top.current && bottom.current) {
      top.current.position.set(open * 0.9, open * 1.2, 0);
      top.current.rotation.z = -open * 0.9;
      bottom.current.position.set(-open * 0.9, -open * 1.4, 0);
      bottom.current.rotation.z = open * 0.9;
      const s = 1 - Math.max(0, (p - 0.75) / 0.2);
      top.current.scale.setScalar(Math.max(s, 0.0001));
      bottom.current.scale.setScalar(Math.max(s, 0.0001));
    }
    if (p >= 0.6) g.rotation.z = 0;

    {
      const ps = pandaState.current;
      ps.pos.set(0, -1.25, 0.2);
      ps.heading = 0;
      ps.posture = "stand";
      ps.mood = "happy";
      ps.glow = 1;
      ps.look = null;
    }
    if (flash.current) flash.current.intensity = p > 0.55 && p < 0.9 ? 14 * Math.sin(((p - 0.55) / 0.35) * Math.PI) : 0;

    if (robotWrap.current) {
      const r = Math.min(1, Math.max(0, (p - 0.62) / 0.38));
      const eased = 1 - Math.pow(1 - r, 3) * Math.cos(r * 6);
      robotWrap.current.scale.setScalar(Math.max(0.0001, p < 0 ? 0.0001 : r > 0 ? eased : 0.0001));
    }
  });

  return (
    <>
      <mesh position={[0, -1.5, 0]} receiveShadow>
        <cylinderGeometry args={[1.25, 1.45, 0.5, 40]} />
        <meshStandardMaterial color="#7d7a92" roughness={0.85} />
      </mesh>
      <mesh position={[0, -1.24, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.9, 1.0, 48]} />
        <meshStandardMaterial color="#67e8f9" emissive="#67e8f9" emissiveIntensity={1.4} toneMapped={false} />
      </mesh>
      <group ref={group} scale={1.45}>
        <group ref={top}>
          <mesh geometry={geo[0]} material={mat} />
        </group>
        <group ref={bottom}>
          <mesh geometry={geo[1]} material={mat} />
        </group>
        {CRACKS.map((c, i) => (
          <mesh
            key={i}
            ref={(m) => {
              crackRefs.current[i] = m;
            }}
            position={[...c.pos]}
            rotation={[0, 0, c.rot]}
            material={crackMat}
            visible={false}
          >
            <boxGeometry args={[0.025, c.len, 0.02]} />
          </mesh>
        ))}
      </group>
      <pointLight ref={flash} position={[0, 0.2, 1.5]} color="#a5f3fc" intensity={0} distance={8} />
      <group ref={robotWrap} position={[0, -1.25, 0.2]} scale={0.0001}>
        <Creature species="panda" state={pandaState} night={0.8} calm={calm} />
      </group>
      {revealed && !calm && <Sparkles count={60} scale={[4, 4, 4]} size={6} speed={0.8} color="#fff1b0" position={[0, 0, 0.5]} />}
    </>
  );
}


function Garden({ calm }: { calm: boolean }) {
  const p = useMemo(() => makePalette(0.16), []);
  const center = useRef(new THREE.Vector3(0, -1, 0));
  const trees = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * Math.PI * 2, r: 9 + (i % 3) * 2.2, h: 3.5 + (i % 4) }) ), []);
  return (
    <>
      <color attach="background" args={[p.sky]} />
      <fog attach="fog" args={[p.fog, 8, 40]} />
      <Sky p={p} center={center} calm={calm} />
      <SceneEnv intensity={0.5} warm={p.warm} />
      <ambientLight intensity={0.35} color="#8f93e6" />
      <directionalLight position={[5, 6, 5]} intensity={1.1} color="#ffb98a" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.76, 0]} receiveShadow>
        <circleGeometry args={[40, 48]} />
        <meshStandardMaterial color="#1f4a38" roughness={1} />
      </mesh>
      {trees.map((t, i) => (
        <group key={i} position={[Math.cos(t.a) * t.r, -1.76, Math.sin(t.a) * t.r - 3]}>
          <mesh position={[0, t.h / 2, 0]}><cylinderGeometry args={[0.2, 0.3, t.h, 7]} /><meshStandardMaterial color="#4a3326" roughness={1} /></mesh>
          <mesh position={[0, t.h + 0.6, 0]}><icosahedronGeometry args={[1.5, 1]} /><meshStandardMaterial color="#2a7a55" flatShading roughness={0.9} /></mesh>
        </group>
      ))}
      <FireflyCloud center={center} p={p} calm={calm} count={20} />
    </>
  );
}

export default function HatchScene({ phase }: { phase: HatchPhase }) {
  const calm = !!useReducedMotion();
  return (
    <div className="relative h-full w-full">
      <ModelWarning />
      <SceneShell night={false} cameraZ={8} cameraPos={[0, 0.8, 8]} fov={38} fallback={<SceneFallback what="hatching scene" />}>
        <Garden calm={calm} />
        <Egg phase={phase} calm={calm} />
      </SceneShell>
    </div>
  );
}
