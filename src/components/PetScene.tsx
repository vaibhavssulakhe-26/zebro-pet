"use client";

import { useReducedMotion } from "framer-motion";
import type { Mood } from "@/lib/types";
import Robot, { RobotSignal } from "./Robot";
import RobotFallback from "./RobotFallback";
import SceneShell from "./SceneShell";

interface Props {
  mood: Mood;
  stage: 1 | 2 | 3;
  signal?: RobotSignal | null;
}

export default function PetScene({ mood, stage, signal }: Props) {
  const calm = !!useReducedMotion();
  return (
    <div className="relative h-full w-full">
      <SceneShell fallback={<RobotFallback mood={mood} stage={stage} />}>
        <Robot mood={mood} stage={stage} signal={signal} calm={calm} />
      </SceneShell>
    </div>
  );
}
