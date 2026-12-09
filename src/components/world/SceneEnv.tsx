"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { useEffect, useState } from "react";

// Image-based lighting and reflections. Uses /hdri/sky.hdr when it exists; otherwise a studio-style
// environment built from light panels, so PBR materials still get believable reflections.
let hdriProbe: Promise<boolean> | null = null;
function hasHdri() {
  hdriProbe ??= fetch("/hdri/sky.hdr", { method: "HEAD" }).then((r) => r.ok && !(r.headers.get("content-type") ?? "").includes("text/html")).catch(() => false);
  return hdriProbe;
}

export default function SceneEnv({ intensity, warm }: { intensity: number; warm: number }) {
  const [hdr, setHdr] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    hasHdri().then((ok) => alive && setHdr(ok));
    return () => {
      alive = false;
    };
  }, []);
  if (hdr === null) return null;
  if (hdr) return <Environment files="/hdri/sky.hdr" environmentIntensity={intensity} />;
  const sun = warm > 0.3 ? "#ffcf94" : "#ffffff";
  return (
    <Environment resolution={256} environmentIntensity={intensity}>
      <Lightformer form="rect" intensity={2.2} color="#bcd9ff" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[24, 24, 1]} />
      <Lightformer form="rect" intensity={3} color={sun} position={[6, 3, 5]} scale={[10, 6, 1]} />
      <Lightformer form="rect" intensity={1} color="#7c8cff" position={[-7, 2, -4]} scale={[10, 5, 1]} />
      <Lightformer form="ring" intensity={0.8} color="#fff1d6" position={[0, 1, -9]} scale={8} />
    </Environment>
  );
}
