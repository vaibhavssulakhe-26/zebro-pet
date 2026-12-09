"use client";

import { useReducedMotion } from "framer-motion";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { eyeHex, Look, speciesArt } from "@/lib/customize";
import type { Mood } from "@/lib/types";
import { useSpriteOk } from "@/lib/use-sprite";
import PetArt from "./PetArt";
import PetSprite, { SpriteSignal } from "./jungle/PetSprite";
import { makePalette } from "./jungle/palette";
import { Ball, Bowl, Ferns, Fireflies, Flowers, Ground, Pond, Rig, Station, Trees } from "./jungle/World";
import Robot from "./Robot";
import RobotFallback from "./RobotFallback";
import SceneShell from "./SceneShell";

export type JungleSignal = SpriteSignal;

interface Props {
  species: string | null;
  look: Look;
  mood: Mood;
  stage: 1 | 2 | 3;
  glow: number;
  daylight: number;
  signal?: JungleSignal | null;
  onPet?: () => void;
  onBowl?: () => void;
  onStation?: () => void;
  onBall?: () => void;
  onFlower?: (i: number) => void;
}

// Plain CSS jungle for devices without WebGL.
export function Fallback2D({ species, look, mood, stage, daylight }: Pick<Props, "species" | "look" | "mood" | "stage" | "daylight">) {
  const day = daylight > 0.5;
  return (
    <div
      className="absolute inset-0 grid place-items-end justify-items-center overflow-hidden pb-6"
      style={{
        background: day
          ? "linear-gradient(#bfeaf0 0%, #7fd0a0 60%, #2f8a4a 100%)"
          : "linear-gradient(#050816 0%, #0b2a3a 60%, #0b2a2a 100%)",
      }}
    >
      <PetArt
        species={species}
        eyeColor={look.eyeColor}
        className="h-[78%] animate-[bob_3s_ease-in-out_infinite] motion-reduce:animate-none"
        fallback={<RobotFallback mood={mood} stage={stage} look={look} />}
        alt="Your pet"
      />
    </div>
  );
}

export default function JungleScene(props: Props) {
  const { species, look, mood, stage, glow, daylight, signal } = props;
  const calm = !!useReducedMotion();
  const palette = useMemo(() => makePalette(daylight), [daylight]);
  const spriteOk = useSpriteOk(species) === true;
  const art = speciesArt(species);
  const eye = eyeHex(look.eyeColor);
  const ball = useRef<THREE.Group>(null);
  const [eating, setEating] = useState(false);
  useEffect(() => {
    if (signal?.type !== "feed") return;
    setEating(true);
    const t = setTimeout(() => setEating(false), 2100);
    return () => clearTimeout(t);
  }, [signal]);

  return (
    <div className="absolute inset-0">
      <SceneShell
        night={false}
        bloomThreshold={0.9}
        cameraPos={[0, 1.8, 7.6]}
        fov={42}
        fallback={<Fallback2D species={species} look={look} mood={mood} stage={stage} daylight={daylight} />}
      >
        <color attach="background" args={[palette.sky]} />
        <fog attach="fog" args={[palette.fog, 9, 30]} />
        <ambientLight intensity={palette.ambient} color={palette.ambientColor} />
        <directionalLight position={[5, 8, 5]} intensity={palette.sun} color="#fff3d6" />
        <directionalLight position={[-5, 4, -3]} intensity={palette.moon} color="#8b5cf6" />

        <Rig calm={calm} />
        <Ground p={palette} />
        <Trees p={palette} />
        <Ferns p={palette} />
        <Pond p={palette} calm={calm} />
        <Flowers p={palette} onPick={props.onFlower} />
        <Fireflies p={palette} calm={calm} />
        <Bowl full={!eating} onClick={props.onBowl} />
        <Station eye={eye} onClick={props.onStation} />
        <Ball refObj={ball} onClick={props.onBall} />

        {/* glow ring under the pet */}
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.9, 1.5, 48]} />
          <meshBasicMaterial color={eye} transparent opacity={0.1 + 0.3 * glow * (0.5 + 0.5 * palette.night)} />
        </mesh>

        {spriteOk && art ? (
          <Suspense fallback={null}>
            <PetSprite art={art} eye={eye} mood={mood} glow={glow} daylight={daylight} signal={signal} calm={calm} onPet={props.onPet} />
          </Suspense>
        ) : (
          <group position={[0, 1.5, 0]} onClick={props.onPet}>
            <Robot mood={mood} stage={stage} look={look} signal={signal?.type === "pet" ? undefined : (signal as never)} calm={calm} glow={glow} />
          </group>
        )}
      </SceneShell>
    </div>
  );
}
