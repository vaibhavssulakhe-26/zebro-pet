"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useReducedMotion } from "framer-motion";
import type { Look } from "@/lib/customize";
import Robot from "./Robot";
import SceneShell from "./SceneShell";

export type HatchPhase = "idle" | "hatching" | "done";

export const HATCH_MS = 3600; // time until the robot is fully revealed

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

function Egg({ phase, calm, look, showRobot }: { phase: HatchPhase; calm: boolean; look?: Look; showRobot: boolean }) {
  const group = useRef<THREE.Group>(null);
  const top = useRef<THREE.Group>(null);
  const bottom = useRef<THREE.Group>(null);
  const crackRefs = useRef<(THREE.Mesh | null)[]>([]);
  const robotWrap = useRef<THREE.Group>(null);
  const flash = useRef<THREE.PointLight>(null);
  const started = useRef(-1);

  const geo = useMemo(() => {
    const pts = eggProfile();
    return [new THREE.LatheGeometry(pts, 32, 0, Math.PI), new THREE.LatheGeometry(pts, 32, Math.PI, Math.PI)];
  }, []);
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#3b2f8f",
        emissive: "#7C3AED",
        emissiveIntensity: 0.6,
        metalness: 0.3,
        roughness: 0.25,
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

    if (flash.current) flash.current.intensity = p > 0.55 && p < 0.9 ? 14 * Math.sin(((p - 0.55) / 0.35) * Math.PI) : 0;

    if (robotWrap.current) {
      const r = Math.min(1, Math.max(0, (p - 0.62) / 0.38));
      const eased = 1 - Math.pow(1 - r, 3) * Math.cos(r * 6);
      robotWrap.current.scale.setScalar(Math.max(0.0001, p < 0 ? 0.0001 : r > 0 ? eased : 0.0001));
    }
  });

  return (
    <>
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
      <group ref={robotWrap} position={[0, 0.5, 0]} scale={0.0001} visible={showRobot}>
        <Robot mood="happy" stage={1} calm={calm} look={look} />
      </group>
    </>
  );
}

function EggFallback({ phase }: { phase: HatchPhase }) {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <svg viewBox="0 0 120 160" className={`h-[70%] ${phase === "hatching" ? "animate-[shake_0.3s_linear_infinite]" : "animate-[bob_3s_ease-in-out_infinite]"} motion-reduce:animate-none`} role="img" aria-label="A glowing egg">
        <ellipse cx="60" cy="90" rx="44" ry="58" fill="#3b2f8f" stroke="#7C3AED" strokeWidth="3" />
        <path d="M40 70 l10 14 l-8 8 l12 14" stroke="#a5f3fc" strokeWidth="3" fill="none" opacity={phase === "idle" ? 0 : 1} />
      </svg>
    </div>
  );
}

export default function HatchScene({ phase, look, showRobot = true }: { phase: HatchPhase; look?: Look; showRobot?: boolean }) {
  const calm = !!useReducedMotion();
  return (
    <div className="relative h-full w-full bg-[radial-gradient(ellipse_at_50%_70%,#0d1330_0%,#04060f_75%)]">
      <SceneShell cameraZ={7.6} fallback={<EggFallback phase={phase} />}>
        <Egg phase={phase} calm={calm} look={look} showRobot={showRobot} />
      </SceneShell>
    </div>
  );
}
