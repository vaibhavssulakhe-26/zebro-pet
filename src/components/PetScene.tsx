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
  glow?: number;
}

export default function PetScene({ mood, stage, signal, look, glow }: Props) {
  const calm = !!useReducedMotion();
  return (
    <div className="relative h-full w-full bg-[radial-gradient(ellipse_at_50%_70%,#0d1330_0%,#04060f_75%)]">
      <SceneShell fallback={<RobotFallback mood={mood} stage={stage} look={look} />}>
        <Robot mood={mood} stage={stage} signal={signal} calm={calm} look={look} glow={glow} />
      </SceneShell>
    </div>
  );
}
