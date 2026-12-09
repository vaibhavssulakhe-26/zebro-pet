"use client";

import { Billboard, Sparkles, useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Mood } from "@/lib/types";

export interface SpriteSignal {
  type: "feed" | "charge" | "play" | "pet" | "wake" | "levelup";
  id: number;
}

interface Props {
  art: string;
  eye: string;
  mood: Mood;
  glow: number; // 0..1 pet light level
  daylight: number;
  signal?: SpriteSignal | null;
  calm: boolean;
  onPet?: () => void;
  height?: number;
  // explore mode drives the position and facing itself
  controlled?: { pos: React.RefObject<THREE.Vector3>; facing: React.RefObject<number> };
  bowlX?: number;
  stationX?: number;
}

const MOOD: Record<Mood, { dim: number; tilt: number; sink: number; speed: number }> = {
  hungry: { dim: 0.62, tilt: 0.07, sink: 0.05, speed: 0.9 },
  tired: { dim: 0.52, tilt: 0.03, sink: 0.22, speed: 0.6 },
  lonely: { dim: 0.7, tilt: -0.06, sink: 0.08, speed: 0.9 },
  neutral: { dim: 0.95, tilt: 0, sink: 0, speed: 1.2 },
  happy: { dim: 1, tilt: 0, sink: 0, speed: 1.5 },
  ecstatic: { dim: 1, tilt: 0, sink: 0, speed: 1.8 },
};

const ANIM = 2.6; // seconds for a care animation
const ease = (x: number) => x * x * (3 - 2 * x);

export default function PetSprite({ art, eye, mood, glow, daylight, signal, calm, onPet, height = 3.7, controlled, bowlX = -2.6, stationX = 2.6 }: Props) {
  const tex = useTexture(art);
  const sleepyArt = art.replace(".png", "-sleepy.png");
  const [sleepy, setSleepy] = useState<THREE.Texture | null>(null);
  const [burst, setBurst] = useState<"spark" | "zap" | null>(null);

  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const light = useRef<THREE.PointLight>(null);
  const hearts = useRef<(THREE.Mesh | null)[]>([]);
  const heartT = useRef<number[]>(Array(6).fill(-1));
  const anim = useRef<{ type: SpriteSignal["type"]; t0: number } | null>(null);
  const blink = useRef({ next: 2.5, until: 0 });
  const facing = useRef(1);
  const dimRef = useRef(1);

  tex.colorSpace = THREE.SRGBColorSpace;
  const aspect = tex.image ? (tex.image as HTMLImageElement).width / (tex.image as HTMLImageElement).height : 1;
  const W = height * aspect;

  // optional "sleepy" art: used for blinks and when tired, if the file exists
  useEffect(() => {
    let alive = true;
    new THREE.TextureLoader().load(
      sleepyArt,
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        if (alive) setSleepy(t);
      },
      undefined,
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [sleepyArt]);
  useEffect(() => () => sleepy?.dispose(), [sleepy]);

  const heartGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.5);
    s.bezierCurveTo(-0.9, 0.1, -0.5, 0.8, 0, 0.35);
    s.bezierCurveTo(0.5, 0.8, 0.9, 0.1, 0, -0.5);
    return new THREE.ShapeGeometry(s);
  }, []);
  useEffect(() => () => heartGeo.dispose(), [heartGeo]);

  useEffect(() => {
    if (!signal) return;
    anim.current = { type: signal.type, t0: -1 };
    if (signal.type === "pet") {
      const now = performance.now();
      heartT.current = heartT.current.map((_, i) => now + i * 120);
    }
    if (signal.type === "charge") setBurst("zap");
    else if (signal.type === "play" || signal.type === "levelup") setBurst("spark");
    const t = setTimeout(() => setBurst(null), 2600);
    return () => clearTimeout(t);
  }, [signal]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const g = root.current;
    const b = body.current;
    if (!g || !b) return;
    const cfg = MOOD[mood];

    // care animation timeline
    let p = -1;
    const a = anim.current;
    if (a) {
      if (a.t0 < 0) a.t0 = t;
      p = (t - a.t0) / ANIM;
      if (p >= 1) {
        anim.current = null;
        p = -1;
      }
    }
    const type = a?.type;
    let x = 0;
    let y = 0;
    let squash = 0;
    let shake = 0;
    if (p >= 0) {
      const go = ease(Math.min(1, p / 0.3));
      const back = ease(Math.min(1, Math.max(0, (p - 0.8) / 0.2)));
      if (type === "feed") {
        x = bowlX * 0.75 * (go - back);
        if (p > 0.3 && p < 0.8) squash = Math.abs(Math.sin(p * Math.PI * 9)) * 0.07;
      } else if (type === "charge") {
        x = stationX * 0.75 * (go - back);
        if (p > 0.3 && p < 0.8 && !calm) shake = Math.sin(t * 60) * 0.03;
      } else if (type === "play") {
        x = Math.sin(p * Math.PI * 3) * 1.7;
        y = calm ? 0 : Math.abs(Math.sin(p * Math.PI * 6)) * 0.5;
      } else if (type === "pet") {
        squash = Math.sin(p * Math.PI) * 0.06;
      } else if (type === "levelup" || type === "wake") {
        y = calm ? 0 : Math.abs(Math.sin(p * Math.PI * 3)) * 0.4;
      }
    }

    // idle breathing
    const breath = calm ? 0 : Math.sin(t * cfg.speed * 1.8) * 0.018;
    const bounce = mood === "ecstatic" && !calm ? Math.abs(Math.sin(t * 3)) * 0.1 : 0;
    b.scale.y = 1 + breath - cfg.sink * 0.4 - squash;
    b.scale.x = (1 - breath * 0.5 + squash * 0.5) * facing.current;
    b.position.y = -cfg.sink + y + bounce;
    b.rotation.z = THREE.MathUtils.damp(b.rotation.z, cfg.tilt + shake, 4, dt);

    if (controlled) {
      g.position.copy(controlled.pos.current!);
      const f = controlled.facing.current ?? 1;
      facing.current = THREE.MathUtils.damp(facing.current, f, 14, dt);
    } else {
      g.position.x = x;
      // art faces left; flip when walking right
      const dir = type === "feed" ? Math.sign(bowlX) : type === "charge" ? Math.sign(stationX) : x > 0.05 ? 1 : -1;
      const walking = p >= 0 && (type === "feed" || type === "charge") && p > 0 && p < 0.3 ? -dir : p > 0.8 && p < 1 && (type === "feed" || type === "charge") ? dir : 0;
      const want = p >= 0 && type === "play" ? (Math.cos(p * Math.PI * 3) > 0 ? -1 : 1) : walking === 0 ? 1 : walking > 0 ? -1 : 1;
      facing.current = THREE.MathUtils.damp(facing.current, want, 12, dt);
    }

    // blink: swap to sleepy art or squish
    const bl = blink.current;
    if (t > bl.next) {
      bl.until = t + 0.16;
      bl.next = t + 2.5 + Math.random() * 3;
    }
    const closed = t < bl.until || mood === "tired";
    if (mat.current) {
      if (sleepy) mat.current.map = closed ? sleepy : tex;
      else if (closed) b.scale.y *= mood === "tired" ? 0.97 : 0.95;
      const target = Math.min(1, cfg.dim * (0.55 + 0.45 * glow) * (0.84 + 0.16 * daylight) * (type === "charge" && p >= 0 ? 1.15 : 1));
      dimRef.current = THREE.MathUtils.damp(dimRef.current, target, 4, dt);
      mat.current.color.setScalar(dimRef.current);
    }
    if (light.current) light.current.intensity = glow * (1.5 + (1 - daylight) * 5) * (mood === "tired" ? 0.5 : 1);

    // hearts
    const now = performance.now();
    hearts.current.forEach((h, i) => {
      if (!h) return;
      const age = (now - heartT.current[i]) / 1400;
      if (age < 0 || age > 1) {
        h.visible = false;
        return;
      }
      h.visible = true;
      h.position.set(Math.sin(i * 2.1 + age * 4) * 0.7, height * 0.7 + age * 1.6, 0.3);
      h.scale.setScalar(0.28 * (1 - age * 0.4));
      (h.material as THREE.MeshBasicMaterial).opacity = 1 - age;
    });
  });

  return (
    <group ref={root}>
      <Billboard follow lockX lockZ>
        <group ref={body}>
          <mesh
            position={[0, height / 2, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onPet?.();
            }}
            onPointerOver={() => (document.body.style.cursor = "pointer")}
            onPointerOut={() => (document.body.style.cursor = "")}
          >
            <planeGeometry args={[W, height]} />
            <meshBasicMaterial ref={mat} map={tex} transparent alphaTest={0.04} toneMapped={false} />
          </mesh>
        </group>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh
            key={i}
            ref={(m) => {
              hearts.current[i] = m;
            }}
            geometry={heartGeo}
            visible={false}
          >
            <meshBasicMaterial color="#f472b6" transparent toneMapped={false} />
          </mesh>
        ))}
      </Billboard>
      <pointLight ref={light} position={[0, height * 0.6, 1.4]} color={eye} distance={9} intensity={2} />
      {(mood === "happy" || mood === "ecstatic" || burst === "spark") && !calm && (
        <Sparkles count={30} scale={[W * 1.1, height * 1.1, 1.5]} size={5} speed={0.6} color={burst === "spark" ? "#fde68a" : "#fbcfe8"} position={[0, height / 2, 0.3]} />
      )}
      {burst === "zap" && !calm && (
        <Sparkles count={40} scale={[W, height, 1.5]} size={7} speed={3} color="#67e8f9" position={[0, height / 2, 0.3]} />
      )}
    </group>
  );
}
