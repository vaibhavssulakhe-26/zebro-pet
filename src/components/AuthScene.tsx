"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { createCreatureState } from "@/lib/creature-state";
import { useDaylight } from "@/lib/daylight";
import { GARDEN, groundY } from "@/lib/world";
import Creature from "./creatures/Creature";
import { makePalette } from "./jungle/palette";
import ModelWarning from "./ModelWarning";
import SceneFallback from "./SceneFallback";
import SceneShell from "./SceneShell";
import Garden from "./world/Garden";
import SceneEnv from "./world/SceneEnv";
import Sky from "./world/Sky";
import Terrain from "./world/Terrain";
import { ForestTrees } from "./world/Vegetation";

export type AuthReaction = { type: "idle" | "typing" | "error" | "success"; id: number };

// the cottage door, where the panda waits
const DOOR = new THREE.Vector3(GARDEN.cottage.x + 1.95, 0, GARDEN.cottage.z + 2.7);

function Scene({ reaction, daylight, calm }: { reaction: React.RefObject<AuthReaction>; daylight: number; calm: boolean }) {
  const p = useMemo(() => makePalette(Math.min(daylight, 0.7)), [daylight]);
  const state = useRef(createCreatureState());
  const seen = useRef(-1);
  const until = useRef(0);
  const { camera } = useThree();
  const center = useRef(DOOR);

  useEffect(() => {
    camera.position.set(DOOR.x + 4.2, groundY(DOOR.x, DOOR.z) + 1.7, DOOR.z + 5.2);
  }, [camera]);

  useFrame(({ clock }) => {
    const s = state.current;
    const r = reaction.current!;
    const t = clock.elapsedTime;
    s.pos.set(DOOR.x, groundY(DOOR.x, DOOR.z), DOOR.z);
    s.heading = 0.9;
    s.speed = 0;
    s.glow = 1;
    if (r.id !== seen.current) {
      seen.current = r.id;
      if (r.type === "success") {
        s.shot = { type: "jump", id: r.id };
        until.current = t + 2;
        s.mood = "ecstatic";
      } else if (r.type === "error") {
        until.current = t + 3;
        s.mood = "lonely";
      } else until.current = t + (r.type === "typing" ? 1.2 : 0);
      if (r.type === "typing") s.noticed = true;
    }
    const active = t < until.current;
    s.posture = r.type === "error" && active ? "stand" : "sit";
    if (!active) {
      s.mood = "happy";
      s.noticed = false;
    }
    s.look = r.type === "typing" && active ? camera.position : null;
    s.voice = r.type === "typing" && active ? "listening" : "idle";
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, DOOR.x + 4.2 + (calm ? 0 : Math.sin(t * 0.15) * 0.4), 0.02);
    camera.lookAt(DOOR.x - 1.2, groundY(DOOR.x, DOOR.z) + 1.2, DOOR.z - 0.4);
  });

  return (
    <>
      <color attach="background" args={[p.sky]} />
      <fog attach="fog" args={[p.fog, 14, 60]} />
      <Sky p={p} center={center} calm={calm} />
      <SceneEnv intensity={0.3 + 0.5 * (1 - p.night)} warm={p.warm} />
      <ambientLight intensity={p.ambient} color={p.ambientColor} />
      <directionalLight position={[6, 9, 5]} intensity={p.sun} color={p.sunColor} />
      <Terrain p={p} />
      <Garden p={p} calm={calm} quality="low" center={center} />
      <ForestTrees p={p} quality="low" />
      <Creature species="panda" state={state} night={p.night} calm={calm} />
    </>
  );
}

export default function AuthScene({ reaction }: { reaction: React.RefObject<AuthReaction> }) {
  const calm = !!useReducedMotion();
  const daylight = useDaylight();
  return (
    <div className="fixed inset-0 z-0">
      <ModelWarning />
      <SceneShell night={false} bloom={false} cameraPos={[0, 2, 8]} fov={42} fallback={<SceneFallback what="garden" />}>
        <Scene reaction={reaction} daylight={daylight} calm={calm} />
      </SceneShell>
    </div>
  );
}
