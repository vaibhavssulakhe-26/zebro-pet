"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { createCreatureState } from "@/lib/creature-state";
import { groundY, pathCurve, pathPointAt, repel, walkY } from "@/lib/world";
import Creature from "./creatures/Creature";
import { Fallback2D } from "./JungleScene";
import { makePalette } from "./jungle/palette";
import SceneShell from "./SceneShell";
import Pathway from "./world/Pathway";
import Terrain from "./world/Terrain";
import { DriftingLeaves, FireflyCloud, ForestTrees, Understory } from "./world/Vegetation";

export const STOPS = [0.03, 0.17, 0.32, 0.48, 0.63, 0.79, 0.94];
const KINDS = ["sign", "tablet", "banner", "sign", "tablet", "banner", "sign"] as const;

interface Props {
  species: "panda" | "panther";
  progress: React.RefObject<number>;
  roam: React.RefObject<{ x: number; y: number }>;
  roaming: React.RefObject<boolean>;
  started: boolean;
}

function Prop({ kind, u, side }: { kind: (typeof KINDS)[number]; u: number; side: number }) {
  const { pos, rot } = useMemo(() => {
    const p = pathPointAt(u);
    const t = pathPointAt(Math.min(1, u + 0.01)).sub(p).setY(0).normalize();
    const n = new THREE.Vector3(-t.z, 0, t.x).multiplyScalar(side * 2.7);
    const at = p.clone().add(n);
    return { pos: [at.x, groundY(at.x, at.z), at.z] as [number, number, number], rot: Math.atan2(-n.x, -n.z) };
  }, [u, side]);
  return (
    <group position={pos} rotation={[0, rot, 0]}>
      {kind === "sign" && (
        <>
          <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.07, 0.09, 1.6, 8]} /><meshStandardMaterial color="#5a3a1c" roughness={1} /></mesh>
          <mesh position={[0, 1.55, 0.02]}><boxGeometry args={[1.6, 0.75, 0.1]} /><meshStandardMaterial color="#9a6a35" roughness={0.9} emissive="#ffb86b" emissiveIntensity={0.12} /></mesh>
        </>
      )}
      {kind === "tablet" && (
        <>
          <mesh position={[0, 0.8, 0]}><boxGeometry args={[1.2, 1.6, 0.28]} /><meshStandardMaterial color="#6b6884" roughness={1} flatShading /></mesh>
          <mesh position={[0, 1.0, 0.16]}><torusGeometry args={[0.28, 0.025, 8, 28]} /><meshStandardMaterial color="#67e8f9" emissive="#67e8f9" emissiveIntensity={1.6} toneMapped={false} /></mesh>
        </>
      )}
      {kind === "banner" && (
        <>
          {[-0.7, 0.7].map((x) => (
            <mesh key={x} position={[x, 1.2, 0]}><cylinderGeometry args={[0.05, 0.06, 2.4, 6]} /><meshStandardMaterial color="#4a3018" /></mesh>
          ))}
          <mesh position={[0, 2.3, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.04, 0.04, 1.5, 6]} /><meshStandardMaterial color="#4a3018" /></mesh>
          <mesh position={[0, 1.55, 0.02]}><planeGeometry args={[1.15, 1.5]} /><meshStandardMaterial color="#7c3aed" emissive="#7c3aed" emissiveIntensity={0.5} side={THREE.DoubleSide} /></mesh>
        </>
      )}
    </group>
  );
}

function Trail({ species, progress, roam, roaming, quality, calm }: Props & { quality: "high" | "low"; calm: boolean }) {
  const p = useMemo(() => makePalette(0.05), []);
  const state = useRef(createCreatureState());
  const petRef = useRef(state.current.pos);
  const torch = useRef<THREE.PointLight>(null);
  const sm = useRef({ u: 0, last: 0, pos: new THREE.Vector3(), init: false, heading: Math.PI });
  const { camera } = useThree();
  const tmp = useMemo(() => ({ x: 0, z: 0 }), []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const s = state.current;
    const m = sm.current;
    const u = progress.current ?? 0;
    if (!m.init) {
      pathPointAt(u, m.pos);
      m.u = u;
      m.last = u;
      m.init = true;
    }
    // scrolling hands control back to the path
    if (Math.abs(u - m.last) > 0.0004) {
      roaming.current = false;
      m.last = u;
    }
    m.u = calm ? u : THREE.MathUtils.damp(m.u, u, 3, dt);
    const input = roam.current!;
    const mag = Math.min(1, Math.hypot(input.x, input.y));
    const prev = s.pos.clone();
    if (mag > 0.08) {
      roaming.current = true;
      const spd = 2.6 * mag;
      const dx = input.x / (mag || 1);
      const dz = input.y / (mag || 1);
      repel(m.pos.x, m.pos.z, 0.9, tmp);
      m.pos.x += (dx + tmp.x * 1.5) * spd * dt;
      m.pos.z += (dz + tmp.z * 1.5) * spd * dt;
      const want = Math.atan2(dx, dz);
      m.heading += Math.atan2(Math.sin(want - m.heading), Math.cos(want - m.heading)) * Math.min(1, dt * 8);
    } else if (!roaming.current) {
      const target = pathPointAt(m.u);
      const ahead = pathPointAt(Math.min(1, m.u + 0.012));
      m.pos.lerp(target, 1 - Math.exp(-5 * dt));
      const want = Math.atan2(ahead.x - target.x, ahead.z - target.z);
      m.heading += Math.atan2(Math.sin(want - m.heading), Math.cos(want - m.heading)) * Math.min(1, dt * 6);
    }
    s.pos.set(m.pos.x, groundY(m.pos.x, m.pos.z), m.pos.z);
    s.heading = m.heading;
    s.speed = Math.min(2.6, prev.distanceTo(s.pos) / Math.max(dt, 1e-3));
    s.mood = "happy";
    s.glow = 1;
    s.look = null;

    // the pet is the torch
    if (torch.current) torch.current.position.set(s.pos.x, s.pos.y + 1.4, s.pos.z + 0.4);

    // chase camera: behind and above, looking at the pet
    const back = new THREE.Vector3(-Math.sin(m.heading), 0, -Math.cos(m.heading));
    const want = new THREE.Vector3(s.pos.x + back.x * 4.4, s.pos.y + 2.3, s.pos.z + back.z * 4.4);
    want.y = Math.max(want.y, groundY(want.x, want.z) + 0.8);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, want.x, 3, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, want.y, 3, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, want.z, 3, dt);
    camera.lookAt(s.pos.x, s.pos.y + 0.9, s.pos.z);
  });

  return (
    <>
      <color attach="background" args={["#070b1c"]} />
      <fog attach="fog" args={["#0a1230", 3, quality === "high" ? 26 : 20]} />
      <ambientLight intensity={0.22} color="#6b74c9" />
      <hemisphereLight args={["#4b5bd6", "#10201c", 0.25]} />
      <directionalLight position={[-6, 8, -4]} intensity={0.35} color="#8b5cf6" />
      <pointLight ref={torch} intensity={species === "panda" ? 26 : 30} distance={20} color={species === "panda" ? "#7dffd9" : "#5fd8ff"} decay={1.6} />
      <Terrain p={p} />
      <Pathway p={p} quality={quality} />
      <ForestTrees p={p} quality={quality} />
      <Understory p={p} quality={quality} />
      <DriftingLeaves center={petRef} p={p} calm={calm} count={quality === "high" ? 36 : 14} />
      <FireflyCloud center={petRef} p={p} calm={calm} count={quality === "high" ? 26 : 12} />
      {STOPS.map((u, i) => (
        <Prop key={i} kind={KINDS[i]} u={u + 0.025} side={i % 2 ? 1 : -1} />
      ))}
      <Creature species={species} state={state} night={1} calm={calm} getGroundY={walkY} />
    </>
  );
}

export const TRAIL_LENGTH = () => pathCurve.getLength();

export default function TrailScene(props: Props) {
  const calm = !!useReducedMotion();
  const quality = useMemo<"high" | "low">(() => (typeof window !== "undefined" && window.innerWidth < 640 ? "low" : "high"), []);
  return (
    <div className="absolute inset-0">
      <SceneShell
        night={false}
        bloom={quality === "high"}
        bloomThreshold={0.75}
        cameraPos={[0, 3, 12]}
        fov={50}
        touchAction="pan-y"
        fallback={<Fallback2D species={props.species} look={{ bodyColor: "midnight", eyeColor: "cyan", accessory: "none" }} mood="happy" stage={1} daylight={0} />}
      >
        <Trail {...props} quality={quality} calm={calm} />
      </SceneShell>
    </div>
  );
}
