"use client";

import { useReducedMotion } from "framer-motion";
import type { Look } from "@/lib/customize";
import type { Mood } from "@/lib/types";
import Robot, { RobotSignal } from "./Robot";
import RobotFallback from "./RobotFallback";
import SceneShell from "./SceneShell";

interface Props {
  mood: Mood;
  stage: 1 | 2 | 3;
  signal?: RobotSignal | null;
  look?: Look;
}

export default function PetScene({ mood, stage, signal, look }: Props) {
  const calm = !!useReducedMotion();
  return (
    <div className="relative h-full w-full">
      <SceneShell fallback={<RobotFallback mood={mood} stage={stage} look={look} />}>
        <Robot mood={mood} stage={stage} signal={signal} calm={calm} look={look} />
      </SceneShell>
    </div>
  );
}
