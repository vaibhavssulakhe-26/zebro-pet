"use client";

import { RoundedBox, Sparkles } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { DEFAULT_LOOK, Look, bodyHex, eyeHex } from "@/lib/customize";
import type { Mood } from "@/lib/types";

export interface RobotSignal {
  type: "feed" | "charge" | "play" | "wake" | "levelup";
  id: number;
}

interface Props {
  mood: Mood;
  stage: 1 | 2 | 3;
  signal?: RobotSignal | null;
  calm?: boolean; // reduced-motion
  look?: Look;
  glow?: number; // 0..1 brightness of the pet's own light
}

// How each mood shapes the face. mouth: -1 smile ... +1 frown.
const FACE: Record<Mood, { open: number; tilt: number; mouth: number; glow: number; light: number }> = {
  hungry: { open: 0.95, tilt: 0.38, mouth: 0.9, glow: 0.8, light: 0.7 },
  tired: { open: 0.38, tilt: 0, mouth: 0.12, glow: 0.45, light: 0.22 },
  lonely: { open: 0.9, tilt: 0.24, mouth: 0.55, glow: 0.7, light: 0.55 },
  neutral: { open: 1, tilt: 0, mouth: 0.04, glow: 1, light: 1 },
  happy: { open: 1, tilt: 0, mouth: -1, glow: 1.5, light: 1.3 },
  ecstatic: { open: 1.1, tilt: 0, mouth: -1.35, glow: 2.1, light: 1.9 },
};

const STAGE_LOOK = {
  1: { scale: 0.88, accent: "#22D3EE" },
  2: { scale: 1.0, accent: "#7C3AED" },
  3: { scale: 1.14, accent: "#F472B6" },
} as const;

const EYE_X = 0.33;
const EYE_Y = 0.12;
const EYE_H = 0.26;
const ANIM_LENGTH = 1.6;

export default function Robot({ mood, stage, signal, calm = false, look = DEFAULT_LOOK, glow = 1 }: Props) {
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const lidL = useRef<THREE.Mesh>(null);
  const lidR = useRef<THREE.Mesh>(null);
  const mouth = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  const orb = useRef<THREE.Mesh>(null);
  const faceLight = useRef<THREE.PointLight>(null);
  const aura = useRef<THREE.PointLight>(null);
  const ring = useRef<THREE.MeshBasicMaterial>(null);
  const glowTarget = useRef(glow);
  const lightLevel = useRef(glow);
  const bodyMat = useRef<THREE.MeshStandardMaterial>(null);

  const pointer = useRef({ x: 0, y: 0 });
  const anim = useRef<{ type: RobotSignal["type"]; t0: number } | null>(null);
  const cur = useRef({ open: 1, tilt: 0, mouth: 0, glow: 1, light: 1 });
  const face = useRef(FACE[mood]);
  const [burst, setBurst] = useState(false);

  const stageLook = STAGE_LOOK[stage];
  const body = bodyHex(look.bodyColor);
  const eye = eyeHex(look.eyeColor);

  const eyeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#22D3EE",
        emissive: "#22D3EE",
        emissiveIntensity: 1,
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => eyeMat.dispose(), [eyeMat]);
  useEffect(() => {
    eyeMat.color.set(eye);
    eyeMat.emissive.set(eye);
  }, [eyeMat, eye]);

  face.current = FACE[mood];
  glowTarget.current = glow;

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  useEffect(() => {
    if (!signal) return;
    anim.current = { type: signal.type, t0: -1 };
    if (signal.type === "play" || signal.type === "levelup") {
      setBurst(true);
      const t = setTimeout(() => setBurst(false), 2200);
      return () => clearTimeout(t);
    }
  }, [signal]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const g = root.current;
    if (!g) return;
    const D = THREE.MathUtils.damp;
    const f = face.current;
    const c = cur.current;
    c.open = D(c.open, f.open, 6, dt);
    c.tilt = D(c.tilt, f.tilt, 6, dt);
    c.mouth = D(c.mouth, f.mouth, 6, dt);
    c.glow = D(c.glow, f.glow, 4, dt);
    c.light = D(c.light, f.light, 4, dt);
    lightLevel.current = D(lightLevel.current, glowTarget.current, 2, dt);

    // one-shot action animation, p goes 0..1
    let p = -1;
    const a = anim.current;
    if (a) {
      if (a.t0 < 0) a.t0 = t;
      p = (t - a.t0) / ANIM_LENGTH;
      if (p >= 1) {
        anim.current = null;
        p = -1;
      }
    }
    const type = a?.type;
    const wave = p >= 0 ? Math.sin(p * Math.PI) : 0;

    // idle float
    const floatAmp = calm ? 0.02 : mood === "tired" ? 0.04 : 0.09;
    let y = Math.sin(t * 1.6) * floatAmp;
    let spin = 0;
    let openBoost = 0;
    let mouthExtra = 0;
    let armUp = 0;
    let nod = 0;
    let shake = 0;
    if (type === "play" && p >= 0 && !calm) {
      y += Math.abs(Math.sin(p * Math.PI * 2)) * 0.45;
      spin = p * Math.PI * 2;
      armUp = wave;
    } else if (type === "play" && p >= 0) {
      armUp = wave;
    }
    if (type === "feed" && p >= 0) {
      nod = Math.sin(p * Math.PI * 6) * 0.14 * wave;
      mouthExtra = -Math.abs(Math.sin(p * Math.PI * 6)) * 0.7;
    }
    if (type === "charge" && p >= 0) {
      shake = Math.sin(p * 60) * 0.03 * wave;
      c.glow = Math.max(c.glow, 2.6 * wave + 1);
    }
    if (type === "wake" && p >= 0) openBoost = 0.4 * wave;
    if (type === "levelup" && p >= 0) {
      spin = p * Math.PI * 2;
      y += wave * 0.3;
      armUp = wave;
    }

    g.position.set(shake, y, 0);
    g.rotation.y = spin;

    if (head.current) {
      const h = head.current;
      const tx = calm ? 0 : pointer.current.x * 0.45;
      const ty = calm ? 0 : pointer.current.y * 0.28;
      h.rotation.y = D(h.rotation.y, tx, 5, dt);
      h.rotation.x = D(h.rotation.x, ty + nod + (mood === "tired" ? 0.18 : 0), 5, dt);
      h.rotation.z = D(h.rotation.z, mood === "hungry" || mood === "lonely" ? 0.06 : 0, 3, dt);
    }

    const open = Math.min(1.25, c.open + openBoost);
    for (const [lid, side] of [
      [lidL, 1],
      [lidR, -1],
    ] as const) {
      if (lid.current) {
        // lid covers the top part of the eye; tilt makes the sad slope
        const cover = Math.min(1, Math.max(0, 1 - open)) + (c.tilt > 0 ? 0.12 : 0);
        lid.current.position.y = EYE_Y + EYE_H / 2 + 0.07 - cover * EYE_H;
        lid.current.rotation.z = side * c.tilt;
      }
    }
    eyeMat.emissiveIntensity = c.glow * (0.35 + 0.65 * lightLevel.current);
    if (mouth.current) {
      mouth.current.scale.y = c.mouth + mouthExtra;
      mouth.current.position.y = -0.2 + (c.mouth > 0 ? -0.03 : 0.02);
    }
    const lit = c.light * lightLevel.current;
    if (faceLight.current) faceLight.current.intensity = lit * 7;
    if (aura.current) aura.current.intensity = lit * 5;
    if (ring.current) ring.current.opacity = 0.06 + 0.3 * lightLevel.current;
    if (bodyMat.current) bodyMat.current.emissiveIntensity = 0.08 + (type === "charge" && p >= 0 ? wave * 0.8 : 0);

    if (armL.current && armR.current) {
      const idle = Math.sin(t * 1.6 + 1) * 0.06;
      const droop = mood === "tired" ? 0.35 : 0;
      const swing = 0.25 + idle - droop * 0.6 + armUp * 2.6;
      armL.current.rotation.z = D(armL.current.rotation.z, swing, 8, dt);
      armR.current.rotation.z = D(armR.current.rotation.z, -swing, 8, dt);
    }
    if (halo.current) halo.current.rotation.z += dt * 1.2;
    if (orb.current) {
      const pulse = 1 + Math.sin(t * 3) * 0.12 + (type === "charge" && p >= 0 ? wave * 0.6 : 0);
      orb.current.scale.setScalar(pulse);
    }
  });

  const accent = stageLook.accent;
  const s = stageLook.scale;
  const sparkling = mood === "ecstatic" || burst;

  return (
    <group scale={s}>
      <group ref={root}>
        {/* body */}
        <RoundedBox args={[1.05, 0.95, 0.8]} radius={0.18} smoothness={4} position={[0, -0.95, 0]}>
          <meshStandardMaterial
            ref={bodyMat}
            color={body}
            metalness={0.55}
            roughness={0.35}
            emissive={accent}
            emissiveIntensity={0.08}
          />
        </RoundedBox>
        {/* chest light */}
        <mesh position={[0, -0.9, 0.41]}>
          <circleGeometry args={[stage === 1 ? 0.1 : 0.14, 24]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2} toneMapped={false} />
        </mesh>
        {stage >= 2 && (
          <mesh position={[0, -1.12, 0.41]}>
            <boxGeometry args={[0.5, 0.04, 0.01]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.6} toneMapped={false} />
          </mesh>
        )}
        {look.accessory === "scarf" && (
          <group position={[0, -0.46, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1.2, 1, 1]}>
              <torusGeometry args={[0.5, 0.11, 10, 32]} />
              <meshStandardMaterial color="#f97316" roughness={0.8} />
            </mesh>
            <RoundedBox args={[0.2, 0.55, 0.06]} radius={0.03} position={[0.28, -0.3, 0.55]} rotation={[0, 0, 0.12]}>
              <meshStandardMaterial color="#f97316" roughness={0.8} />
            </RoundedBox>
          </group>
        )}
        {/* feet */}
        {[-0.28, 0.28].map((x) => (
          <RoundedBox key={x} args={[0.34, 0.2, 0.5]} radius={0.07} position={[x, -1.5, 0.05]}>
            <meshStandardMaterial color="#10162f" metalness={0.6} roughness={0.4} />
          </RoundedBox>
        ))}
        {/* arms, pivot at the shoulder */}
        {[
          { ref: armL, x: 0.68 },
          { ref: armR, x: -0.68 },
        ].map(({ ref, x }) => (
          <group key={x} ref={ref} position={[x, -0.6, 0]}>
            <mesh position={[x > 0 ? 0.08 : -0.08, -0.32, 0]}>
              <capsuleGeometry args={[0.1, 0.42, 4, 10]} />
              <meshStandardMaterial color={body} metalness={0.55} roughness={0.35} />
            </mesh>
            <mesh position={[x > 0 ? 0.1 : -0.1, -0.66, 0]}>
              <sphereGeometry args={[0.12, 14, 14]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.7} toneMapped={false} />
            </mesh>
            {stage === 3 && (
              <RoundedBox args={[0.3, 0.14, 0.34]} radius={0.05} position={[x > 0 ? 0.06 : -0.06, 0.02, 0]}>
                <meshStandardMaterial color={accent} metalness={0.7} roughness={0.3} emissive={accent} emissiveIntensity={0.3} />
              </RoundedBox>
            )}
          </group>
        ))}

        {/* head */}
        <group ref={head} position={[0, 0.2, 0]}>
          <RoundedBox args={[1.6, 1.2, 1.1]} radius={0.28} smoothness={5}>
            <meshStandardMaterial color={body} metalness={0.55} roughness={0.3} />
          </RoundedBox>
          {/* screen */}
          <RoundedBox args={[1.3, 0.9, 0.06]} radius={0.12} smoothness={3} position={[0, 0, 0.55]}>
            <meshStandardMaterial color="#050816" metalness={0.2} roughness={0.15} />
          </RoundedBox>
          <group position={[0, 0, 0.6]}>
            {[
              { lid: lidL, x: -EYE_X },
              { lid: lidR, x: EYE_X },
            ].map(({ lid, x }) => (
              <group key={x} position={[x, 0, 0]}>
                <mesh position={[0, EYE_Y, 0]} scale={[1, 1, 0.4]} material={eyeMat}>
                  <capsuleGeometry args={[0.1, 0.07, 6, 14]} />
                </mesh>
                <mesh ref={lid} position={[0, EYE_Y + 0.2, 0.03]}>
                  <boxGeometry args={[0.4, 0.14, 0.03]} />
                  <meshStandardMaterial color="#050816" />
                </mesh>
              </group>
            ))}
            <mesh ref={mouth} position={[0, -0.2, 0]}>
              <torusGeometry args={[0.15, 0.025, 8, 28, Math.PI]} />
              <meshStandardMaterial color={eye} emissive={eye} emissiveIntensity={1.4} toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
          <pointLight ref={faceLight} position={[0, 0, 1.6]} color={eye} distance={7} intensity={2} />

          {/* side panels (stage 2+) */}
          {stage >= 2 &&
            [-0.84, 0.84].map((x) => (
              <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.24, 0.24, 0.12, 20]} />
                <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.9} metalness={0.4} roughness={0.3} toneMapped={false} />
              </mesh>
            ))}

          {look.accessory === "goggles" && (
            <group position={[0, 0.5, 0]}>
              <RoundedBox args={[1.66, 0.14, 1.16]} radius={0.05}>
                <meshStandardMaterial color="#3f3f46" roughness={0.7} />
              </RoundedBox>
              {[-0.32, 0.32].map((x) => (
                <group key={x} position={[x, 0.02, 0.6]} rotation={[Math.PI / 2, 0, 0]}>
                  <mesh>
                    <cylinderGeometry args={[0.17, 0.17, 0.1, 20]} />
                    <meshStandardMaterial color="#71717a" metalness={0.8} roughness={0.3} />
                  </mesh>
                  <mesh position={[0, 0.06, 0]}>
                    <cylinderGeometry args={[0.12, 0.12, 0.03, 20]} />
                    <meshStandardMaterial color={eye} emissive={eye} emissiveIntensity={0.9} transparent opacity={0.8} toneMapped={false} />
                  </mesh>
                </group>
              ))}
            </group>
          )}
          {look.accessory === "headphones" && (
            <group>
              <mesh scale={[1, 0.78, 1]}>
                <torusGeometry args={[0.9, 0.06, 10, 36, Math.PI]} />
                <meshStandardMaterial color="#27272a" metalness={0.6} roughness={0.4} />
              </mesh>
              {[-0.94, 0.94].map((x) => (
                <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.3, 0.3, 0.22, 24]} />
                  <meshStandardMaterial color="#27272a" metalness={0.5} roughness={0.4} emissive={eye} emissiveIntensity={0.25} />
                </mesh>
              ))}
            </group>
          )}
          {look.accessory === "antenna" && (
            <group position={[0.5, 0.6, 0]}>
              {[0, 1, 2, 3, 4].map((i) => (
                <mesh key={i} position={[0, 0.07 + i * 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.07, 0.018, 6, 16]} />
                  <meshStandardMaterial color="#a1a1aa" metalness={0.8} roughness={0.3} />
                </mesh>
              ))}
              <mesh position={[0, 0.66, 0]}>
                <octahedronGeometry args={[0.11]} />
                <meshStandardMaterial color={eye} emissive={eye} emissiveIntensity={2} toneMapped={false} />
              </mesh>
            </group>
          )}

          {/* antenna */}
          {(stage === 3 ? [-0.38, 0.38] : [0]).map((x) => (
            <group key={x} position={[x, 0.6, 0]} rotation={[0, 0, x * 0.35]}>
              <mesh position={[0, 0.2, 0]}>
                <cylinderGeometry args={[0.03, 0.03, 0.4, 8]} />
                <meshStandardMaterial color="#8892b8" metalness={0.8} roughness={0.3} />
              </mesh>
              <mesh ref={x <= 0 ? orb : undefined} position={[0, 0.46, 0]}>
                <sphereGeometry args={[stage === 1 ? 0.08 : 0.12, 16, 16]} />
                <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2.2} toneMapped={false} />
              </mesh>
            </group>
          ))}
          {stage === 3 && (
            <mesh ref={halo} position={[0, 1.25, 0]} rotation={[Math.PI / 2.4, 0, 0]}>
              <torusGeometry args={[0.45, 0.025, 8, 40]} />
              <meshStandardMaterial color="#FBBF24" emissive="#FBBF24" emissiveIntensity={1.8} toneMapped={false} />
            </mesh>
          )}
        </group>
      </group>

      {/* the pet is the main light of the scene */}
      <pointLight ref={aura} position={[0, -0.2, 2.6]} color={eye} distance={11} intensity={4} />

      {/* ground glow */}
      <mesh position={[0, -1.62, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.7, 1.15, 48]} />
        <meshBasicMaterial ref={ring} color={eye} transparent opacity={0.3} />
      </mesh>

      {sparkling && !calm && (
        <Sparkles count={36} scale={[3, 3.4, 3]} size={5} speed={0.7} color="#a5f3fc" position={[0, -0.3, 0]} />
      )}
    </group>
  );
}
