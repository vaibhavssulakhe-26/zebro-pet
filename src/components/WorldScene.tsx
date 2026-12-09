"use client";

import { useFrame } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { createCreatureState, VoicePhase } from "@/lib/creature-state";
import type { Look } from "@/lib/customize";
import type { Mood } from "@/lib/types";
import { groundY, walkY } from "@/lib/world";
import Creature from "./creatures/Creature";
import SceneFallback from "./SceneFallback";
import { makePalette } from "./jungle/palette";
import SceneEnv from "./world/SceneEnv";
import { Ball, Bowl, Station } from "./jungle/World";
import { setAmbientNight } from "@/lib/sound";
import ModelWarning from "./ModelWarning";
import SceneShell from "./SceneShell";
import Brain, { BALL, BOWL, Inbox, STATION, WorldCommand } from "./world/Brain";
import CameraRig, { CameraControls, CameraMode } from "./world/CameraRig";
import Garden, { Lantern } from "./world/Garden";
import Pathway from "./world/Pathway";
import Sky from "./world/Sky";
import Terrain from "./world/Terrain";
import { DriftingLeaves, FireflyCloud, ForestTrees, Understory } from "./world/Vegetation";

interface Props {
  species: "panda";
  look: Look;
  mood: Mood;
  stage: 1 | 2 | 3;
  glow: number;
  daylight: number;
  command: WorldCommand | null;
  voice: VoicePhase;
  mouth: React.RefObject<number>;
  cameraMode?: CameraMode;
  hero?: boolean;
  onPet?: () => void;
  onBowl?: () => void;
  onStation?: () => void;
  onBall?: () => void;
  onSwing?: () => void;
  onStatus?: (s: string) => void;
}

function blobTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, "rgba(0,0,0,0.55)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Soft shadow under the pet, so it always looks grounded even where real shadows are off.
function ContactShadow({ pos, size, night }: { pos: React.RefObject<THREE.Vector3>; size: number; night: number }) {
  const mesh = useRef<THREE.Mesh>(null);
  const tex = useMemo(blobTexture, []);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const p = pos.current!;
    m.position.set(p.x, walkY(p.x, p.z) + 0.12, p.z); // above the flagstones so it never cuts through them
  });
  return (
    <mesh ref={mesh} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} opacity={0.55 + 0.25 * night} />
    </mesh>
  );
}

// Keeps the sun's shadow box centred on the pet.
function Sun({ pos, intensity, shadows, color }: { pos: React.RefObject<THREE.Vector3>; intensity: number; shadows: boolean; color: THREE.Color }) {
  const light = useRef<THREE.DirectionalLight>(null);
  useFrame(() => {
    const l = light.current;
    if (!l) return;
    const p = pos.current!;
    // snap to a coarse grid so the shadow map doesn't crawl (shimmer) as the pet walks
    const sx = Math.round(p.x / 0.5) * 0.5;
    const sz = Math.round(p.z / 0.5) * 0.5;
    l.position.set(sx + 6, 11, sz + 5);
    l.target.position.set(sx, 0, sz);
    l.target.updateMatrixWorld();
  });
  return (
    <>
      <directionalLight
        ref={light}
        intensity={intensity}
        color={color}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-bias={-0.0006}
        shadow-normalBias={0.05}
      />
      {light.current && <primitive object={light.current.target} />}
    </>
  );
}

function World(props: Props & { quality: "high" | "low"; calm: boolean }) {
  const { species, mood, glow, daylight, command, voice, mouth, cameraMode = "follow", hero = false, quality, calm } = props;
  const p = useMemo(() => makePalette(daylight), [daylight]);
  const state = useRef(createCreatureState());
  const inbox = useRef<Inbox>([]);
  const marker = useRef<THREE.Group>(null);
  const ballRef = useRef<THREE.Group>(null);
  const controls = useRef<CameraControls>({ yaw: hero ? 0 : 2.55, pitch: hero ? 0.22 : 0.3, dist: hero ? 6.5 : 8.6, freeTarget: new THREE.Vector3() });
  const petPos = state.current.pos;
  const petPosRef = useRef(petPos);
  const headingRef = useRef(0);
  useEffect(() => setAmbientNight(p.night), [p.night]);
  useFrame(() => void (headingRef.current = state.current.heading));

  const onGround = (e: { delta: number; point: THREE.Vector3; stopPropagation: () => void }) => {
    if (hero || e.delta > 6) return;
    e.stopPropagation();
    inbox.current.push({ type: "goto", point: e.point.clone() });
  };

  const at = (v: THREE.Vector3, ox: number, oz: number) => [v.x - ox, groundY(v.x, v.z), v.z - oz] as [number, number, number];

  return (
    <>
      <color attach="background" args={[p.sky]} />
      <fog attach="fog" args={[p.fog, 16, quality === "high" ? 70 : 48]} />
      <Sky p={p} center={petPosRef} calm={calm} />
      <SceneEnv intensity={0.25 + 0.55 * (1 - p.night)} warm={p.warm} />
      <ambientLight intensity={p.ambient} color={p.ambientColor} />
      <hemisphereLight args={["#bfe9ff", "#2a3a2a", 0.25 + 0.35 * (1 - p.night)]} />
      <Sun pos={petPosRef} intensity={p.sun} color={p.sunColor} shadows={quality === "high"} />
      <directionalLight position={[-5, 6, -4]} intensity={p.moon + 0.2} color="#8b5cf6" />

      <Terrain p={p} onGround={onGround as never} />
      <Garden p={p} calm={calm} quality={quality} center={petPosRef} onSwing={props.onSwing} />
      <Lantern pos={petPosRef} heading={headingRef} p={p} />
      <Pathway p={p} quality={quality} />
      <ForestTrees p={p} quality={quality} />
      <Understory p={p} quality={quality} />
      <DriftingLeaves center={petPosRef} p={p} calm={calm} count={quality === "high" ? 48 : 20} />
      <FireflyCloud center={petPosRef} p={p} calm={calm} count={quality === "high" ? 30 : 14} />

      <group position={at(BOWL, -2.6, 1.3)}>
        <Bowl full onClick={props.onBowl} />
      </group>
      <group position={at(STATION, 2.6, 1.3)}>
        <Station eye="#35d3ff" onClick={props.onStation} />
      </group>
      <group position={at(BALL, 1.2, 2.2)}>
        <Ball refObj={ballRef} onClick={props.onBall} />
      </group>

      <group ref={marker} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.28, 0.4, 32]} />
          <meshBasicMaterial color="#67e8f9" transparent opacity={0.9} toneMapped={false} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.18, 24]} />
          <meshBasicMaterial color="#67e8f9" transparent opacity={0.35} toneMapped={false} />
        </mesh>
      </group>

      <Creature
        species={species}
        state={state}
        night={p.night}
        calm={calm}
        onClick={props.onPet}
        getGroundY={walkY}
      />
      <ContactShadow pos={petPosRef} size={2.2} night={p.night} />

      <Brain
        state={state}
        species={species}
        mood={mood}
        glow={glow}
        command={command}
        voice={voice}
        mouth={mouth}
        inbox={inbox}
        marker={marker}
        hero={hero}
        calm={calm}
        onStatus={props.onStatus}
      />
      <CameraRig target={petPosRef} mode={cameraMode} interactive={!hero} controls={controls} auto={hero} />
    </>
  );
}

export default function WorldScene(props: Props) {
  const calm = !!useReducedMotion();
  const quality = useMemo<"high" | "low">(() => (typeof window !== "undefined" && window.innerWidth < 640 ? "low" : "high"), []);
  return (
    <div className="absolute inset-0">
      <ModelWarning />
      <SceneShell
        night={false}
        shadows={quality === "high"}
        bloom={quality === "high"}
        bloomThreshold={0.8}
        cameraPos={[0, 4, 14]}
        fov={45}
        touchAction="none"
        fallback={<SceneFallback what="garden" />}
      >
        <World {...props} quality={quality} calm={calm} />
      </SceneShell>
    </div>
  );
}
