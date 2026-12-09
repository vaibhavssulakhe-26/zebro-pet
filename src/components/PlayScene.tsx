"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { EXPLORE } from "@/lib/pet-config";
import type { Look } from "@/lib/customize";
import type { Mood } from "@/lib/types";
import PetArt from "./PetArt";
import Creature from "./creatures/Creature";
import { createCreatureState } from "@/lib/creature-state";
import { makePalette } from "./jungle/palette";
import { Tufts } from "./jungle/World";
import Garden from "./world/Garden";
import Sky from "./world/Sky";
import Terrain from "./world/Terrain";
import { ForestTrees } from "./world/Vegetation";
import { groundY, repel } from "@/lib/world";
import { seeded } from "./jungle/rand";
import Robot from "./Robot";
import RobotFallback from "./RobotFallback";
import SceneShell from "./SceneShell";

export interface Game {
  fireflies: number;
  fruits: number;
  hits: number;
  time: number;
}
export type GameEvent = "firefly" | "fruit" | "hit" | "end";

interface Props {
  runId: number;
  running: boolean;
  game: React.RefObject<Game>;
  joy: React.RefObject<{ x: number; y: number }>;
  species: string | null;
  look: Look;
  mood: Mood;
  stage: 1 | 2 | 3;
  glow: number;
  daylight: number;
  onEvent: (e: GameEvent) => void;
}

const BOUND = 17;
const SPEED = 5.8;
const rnd = seeded(7);

function spawnAway(v: THREE.Vector3, from: THREE.Vector3, minD: number) {
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 4 + Math.random() * (BOUND - 4);
    v.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    if (v.distanceTo(from) > minD) return;
  }
}

function World(props: Props & { calm: boolean }) {
  const { runId, running, game, joy, species, look, mood, stage, glow, daylight, calm, onEvent } = props;
  const palette = useMemo(() => makePalette(daylight), [daylight]);
  const { camera } = useThree();

  const pos = useRef(new THREE.Vector3());
  const facing = useRef(1);
  const keys = useRef<Record<string, boolean>>({});
  const stun = useRef(0);
  const invuln = useRef(0);
  const ended = useRef(false);
  const robotRef = useRef<THREE.Group>(null);
  const rep2 = useMemo(() => ({ x: 0, z: 0 }), []);
  const petRef2 = pos;
  const cState = useRef(createCreatureState());
  const heading = useRef(0);
  const curSpeed = useRef(0);

  const flies = useRef(Array.from({ length: 10 }, () => ({ p: new THREE.Vector3(), a: new THREE.Vector3(), ph: rnd() * 6 }))).current;
  const fruits = useRef(Array.from({ length: 5 }, () => ({ p: new THREE.Vector3(), ph: rnd() * 6 }))).current;
  const blobs = useRef(Array.from({ length: 4 }, () => ({ p: new THREE.Vector3(), ph: rnd() * 6 }))).current;
  const flyMesh = useRef<(THREE.Mesh | null)[]>([]);
  const fruitMesh = useRef<(THREE.Mesh | null)[]>([]);
  const blobMesh = useRef<(THREE.Mesh | null)[]>([]);

  // (re)start a run
  useEffect(() => {
    pos.current.set(0, 0, 6);
    stun.current = 0;
    invuln.current = 0;
    ended.current = false;
    flies.forEach((f) => (spawnAway(f.a, pos.current, 3), f.p.copy(f.a)));
    fruits.forEach((f) => spawnAway(f.p, pos.current, 4));
    blobs.forEach((b) => spawnAway(b.p, pos.current, 9));
  }, [runId, flies, fruits, blobs]);

  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      keys.current[e.key.toLowerCase()] = true;
      if (e.key.startsWith("Arrow") || e.key === " ") e.preventDefault();
    };
    const up = (e: KeyboardEvent) => (keys.current[e.key.toLowerCase()] = false);
    window.addEventListener("keydown", dn);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", dn);
      window.removeEventListener("keyup", up);
    };
  }, []);

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const t = state.clock.elapsedTime;
    const g = game.current!;

    if (running && !ended.current) {
      g.time = Math.max(0, g.time - dt);
      stun.current = Math.max(0, stun.current - dt);
      invuln.current = Math.max(0, invuln.current - dt);

      const k = keys.current;
      let dx = (k["d"] || k["arrowright"] ? 1 : 0) - (k["a"] || k["arrowleft"] ? 1 : 0) + joy.current!.x;
      let dz = (k["s"] || k["arrowdown"] ? 1 : 0) - (k["w"] || k["arrowup"] ? 1 : 0) + joy.current!.y;
      const len = Math.hypot(dx, dz);
      if (len > 1) {
        dx /= len;
        dz /= len;
      }
      const sp = SPEED * (stun.current > 0 ? 0.35 : 1);
      repel(pos.current.x, pos.current.z, 0.8, rep2);
      pos.current.x = THREE.MathUtils.clamp(pos.current.x + (dx * sp + rep2.x * 3) * dt, -BOUND, BOUND);
      pos.current.z = THREE.MathUtils.clamp(pos.current.z + (dz * sp + rep2.z * 3) * dt, -BOUND, BOUND);
      if (dx > 0.15) facing.current = -1; // art faces left
      else if (dx < -0.15) facing.current = 1;

      flies.forEach((f, i) => {
        f.p.set(f.a.x + Math.sin(t * 0.9 + f.ph) * 1.2, 0.9 + Math.sin(t * 2 + f.ph) * 0.3, f.a.z + Math.cos(t * 0.7 + f.ph) * 1.2);
        if (Math.hypot(f.p.x - pos.current.x, f.p.z - pos.current.z) < 1.1) {
          g.fireflies++;
          onEvent("firefly");
          spawnAway(f.a, pos.current, 5);
        }
        void i;
      });
      fruits.forEach((f) => {
        if (Math.hypot(f.p.x - pos.current.x, f.p.z - pos.current.z) < 1.2) {
          g.fruits++;
          onEvent("fruit");
          spawnAway(f.p, pos.current, 6);
        }
      });
      const chase = 1.7 + ((EXPLORE.durationSec - g.time) / EXPLORE.durationSec) * 1.4;
      blobs.forEach((b) => {
        const vx = pos.current.x - b.p.x;
        const vz = pos.current.z - b.p.z;
        const d = Math.hypot(vx, vz) || 1;
        b.p.x += (vx / d) * chase * dt;
        b.p.z += (vz / d) * chase * dt;
        if (d < 1.1 && invuln.current <= 0) {
          g.hits++;
          stun.current = 1;
          invuln.current = 1.6;
          onEvent("hit");
          spawnAway(b.p, pos.current, 10);
        }
      });

      if (g.time <= 0) {
        ended.current = true;
        onEvent("end");
      }
    }

    // drive the 3D pet: face the way it runs, legs follow the real speed
    const cs = cState.current;
    pos.current.y = groundY(pos.current.x, pos.current.z);
    cs.pos.copy(pos.current);
    if (running && !ended.current) {
      const kk = keys.current;
      const mx = (kk["d"] || kk["arrowright"] ? 1 : 0) - (kk["a"] || kk["arrowleft"] ? 1 : 0) + joy.current!.x;
      const mz = (kk["s"] || kk["arrowdown"] ? 1 : 0) - (kk["w"] || kk["arrowup"] ? 1 : 0) + joy.current!.y;
      const ml = Math.min(1, Math.hypot(mx, mz));
      if (ml > 0.05) {
        const want = Math.atan2(mx, mz);
        heading.current += Math.atan2(Math.sin(want - heading.current), Math.cos(want - heading.current)) * Math.min(1, dt * 10);
      }
      curSpeed.current = THREE.MathUtils.damp(curSpeed.current, ml * SPEED * (stun.current > 0 ? 0.35 : 1), 8, dt);
    } else curSpeed.current = THREE.MathUtils.damp(curSpeed.current, 0, 8, dt);
    cs.heading = heading.current;
    cs.speed = Math.min(curSpeed.current, 4.2); // the stride tops out here, so very fast runs slide a little
    cs.mood = mood;
    cs.glow = glow;
    cs.look = null;

    // meshes
    flies.forEach((f, i) => {
      const m = flyMesh.current[i];
      if (m) m.position.set(f.p.x, groundY(f.p.x, f.p.z) + f.p.y, f.p.z);
    });
    fruits.forEach((f, i) => {
      const m = fruitMesh.current[i];
      if (m) m.position.set(f.p.x, groundY(f.p.x, f.p.z) + 0.7 + Math.sin(t * 2 + f.ph) * 0.15, f.p.z);
    });
    blobs.forEach((b, i) => {
      const m = blobMesh.current[i];
      if (!m) return;
      m.position.set(b.p.x + Math.sin(t * 25 + b.ph) * 0.04, groundY(b.p.x, b.p.z) + 0.7 + Math.sin(t * 3 + b.ph) * 0.12, b.p.z);
      m.scale.setScalar(0.85 + Math.sin(t * 9 + b.ph) * 0.12);
    });
    if (robotRef.current) {
      robotRef.current.position.set(pos.current.x, 1.5, pos.current.z);
      robotRef.current.rotation.y = facing.current > 0 ? -0.4 : 0.4;
    }

    // follow camera
    const cx = pos.current.x;
    const cz = pos.current.z + 6.6;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, cx, 4, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, pos.current.y + 3.2, 4, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, cz, 4, dt);
    camera.lookAt(pos.current.x, pos.current.y + 1.2, pos.current.z);
  });

  return (
    <>
      <color attach="background" args={[palette.sky]} />
      <fog attach="fog" args={[palette.fog, 10, 44]} />
      <ambientLight intensity={palette.ambient} color={palette.ambientColor} />
      <directionalLight position={[5, 8, 5]} intensity={palette.sun} color={palette.sunColor} />
      <directionalLight position={[-5, 4, -3]} intensity={palette.moon} color="#8b5cf6" />

      <Sky p={palette} center={petRef2} calm={calm} />
      <Terrain p={palette} />
      <Garden p={palette} calm={calm} quality="low" center={petRef2} />
      <ForestTrees p={palette} quality="low" />
      <Tufts p={palette} />

      {flies.map((_, i) => (
        <mesh key={`f${i}`} ref={(m) => void (flyMesh.current[i] = m)}>
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshBasicMaterial color="#fde68a" toneMapped={false} />
        </mesh>
      ))}
      {fruits.map((_, i) => (
        <mesh key={`u${i}`} ref={(m) => void (fruitMesh.current[i] = m)}>
          <sphereGeometry args={[0.32, 14, 14]} />
          <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={1.4} toneMapped={false} />
        </mesh>
      ))}
      {blobs.map((_, i) => (
        <mesh key={`b${i}`} ref={(m) => void (blobMesh.current[i] = m)}>
          <icosahedronGeometry args={[0.55, 1]} />
          <meshStandardMaterial color="#0b0614" emissive="#86198f" emissiveIntensity={0.45} flatShading />
        </mesh>
      ))}

      {species === "panda" ? (
        <Creature species={species} state={cState} night={palette.night} calm={calm} />
      ) : (
        <group ref={robotRef}>
          <Robot mood={mood} stage={stage} look={look} calm={calm} glow={glow} />
        </group>
      )}
    </>
  );
}

export default function PlayScene(props: Props) {
  const calm = !!useReducedMotion();
  return (
    <div className="absolute inset-0">
      <SceneShell
        night={false}
        bloomThreshold={0.9}
        touchAction="none"
        cameraPos={[0, 3.6, 7.5]}
        fov={48}
        fallback={
          <div className="absolute inset-0 grid place-items-center bg-gradient-to-b from-[#0b2a3a] to-[#0b2a2a] p-6 text-center">
            <div>
              <PetArt species={props.species} className="mx-auto h-40" fallback={<RobotFallback mood={props.mood} stage={props.stage} look={props.look} />} />
              <p className="mt-4 text-sm text-slate-200">Explore mode needs WebGL, which isn&apos;t available on this device. Try the care actions on the dashboard instead.</p>
            </div>
          </div>
        }
      >
        <World {...props} calm={calm} />
      </SceneShell>
    </div>
  );
}
