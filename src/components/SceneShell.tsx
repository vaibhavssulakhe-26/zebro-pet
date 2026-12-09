"use client";

import { Bloom, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import { Canvas } from "@react-three/fiber";
import { Component, ReactNode, useEffect, useState } from "react";

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch {
    return false;
  }
}

const NIGHT = { ambient: 0.07, rim: 0.55 };

export function SceneLoader({ label = "Booting 3D scene" }: { label?: string }) {
  return (
    <div className="absolute inset-0 grid place-items-center" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3 text-sm text-cyan-200/80 font-mono">
        <span className="h-10 w-10 rounded-full border-2 border-cyan-400/30 border-t-cyan-300 animate-spin motion-reduce:animate-none" />
        {label}...
      </div>
    </div>
  );
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn("3D scene crashed, showing 2D fallback", err);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

interface Props {
  children: ReactNode;
  fallback: ReactNode;
  cameraZ?: number;
  night?: boolean; // built-in dim night lighting; turn off when the scene brings its own
  bloomThreshold?: number;
  touchAction?: string;
  cameraPos?: [number, number, number];
  fov?: number;
  shadows?: boolean;
  bloom?: boolean;
  vignette?: boolean;
}

export default function SceneShell({ children, fallback, cameraZ = 7.4, night = true, bloomThreshold = 0.55, touchAction = "pan-y", cameraPos, fov = 35, shadows = false, bloom = true, vignette = true }: Props) {
  const [support, setSupport] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const [lost, setLost] = useState(false);
  const desktop = typeof window !== "undefined" && window.innerWidth >= 900 && !window.matchMedia("(pointer: coarse)").matches;

  useEffect(() => setSupport(webglAvailable()), []);

  if (support === null) return <SceneLoader />;
  if (!support || lost) return <>{fallback}</>;

  return (
    <Boundary fallback={fallback}>
      {!ready && <SceneLoader />}
      <Canvas
        dpr={desktop ? [1, 2] : [1, 1.5]}
        shadows={shadows}
        gl={{ antialias: !bloom, alpha: true, powerPreference: "high-performance" }}
        camera={{ position: cameraPos ?? [0, -0.3, cameraZ], fov }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            setLost(true);
          });
          setReady(true);
        }}
        style={{ touchAction }}
      >
        {night && (
          <>
            {/* night nursery: almost no ambient light, the pet's glow does the work */}
            <ambientLight intensity={NIGHT.ambient} color="#6b74c9" />
            <directionalLight position={[-4, 2, -2]} intensity={NIGHT.rim} color="#7C3AED" />
          </>
        )}
        {children}
        {bloom && (
          <EffectComposer multisampling={desktop ? 4 : 0}>
            <Bloom intensity={0.85} luminanceThreshold={bloomThreshold} luminanceSmoothing={0.2} mipmapBlur />
            {desktop ? <Noise opacity={0.03} /> : <></>}
            {vignette ? <Vignette offset={0.3} darkness={0.55} /> : <></>}
          </EffectComposer>
        )}
      </Canvas>
    </Boundary>
  );
}
