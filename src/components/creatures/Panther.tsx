"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import Quadruped, { RigRefs, Slots, Spec } from "./Quadruped";
import type { CreatureState } from "@/lib/creature-state";

export const PANTHER_SPEC: Spec = {
  legs: {
    L1: 0.42,
    L2: 0.44,
    front: { x: 0.17, y: -0.12, z: 0.5 },
    rear: { x: 0.18, y: -0.1, z: -0.5 },
    stride: 0.3,
    lift: 0.16,
    duty: 0.58,
    frontKneeForward: false,
    rearKneeForward: true,
  },
  neck: { y: 0.3, z: 0.74 },
  maxSpeed: 2.6,
  tail: { y: 0.08, z: -0.78 },
  headLimits: { yaw: 1.05, pitch: 0.5 },
  sitHeight: 0.6,
};

const DARK = "#272a40";
const DARK_HI = "#34374f";
const PLATE = "#6e6c88";
const CYAN = "#3fd8ff";
const VIOLET = "#a78bfa";

const HORN_MAT = new THREE.MeshStandardMaterial({
  color: "#bfe9ff",
  emissive: "#7fd2ff",
  emissiveIntensity: 1.1,
  transparent: true,
  opacity: 0.8,
  toneMapped: false,
});

function Horn({ sx }: { sx: number }) {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(sx * 0.03, 0.12, -0.01),
      new THREE.Vector3(sx * 0.1, 0.24, 0),
      new THREE.Vector3(sx * 0.07, 0.36, 0.03),
    ]);
    return new THREE.TubeGeometry(curve, 16, 0.028, 8, false);
  }, [sx]);
  return <mesh geometry={geo} material={HORN_MAT} />;
}

// Long glowing tail: a chain of segments that ripples.
function Tail({ state, glowMat }: { state: React.RefObject<CreatureState>; glowMat: THREE.Material }) {
  const segs = useRef<(THREE.Group | null)[]>([]);
  const N = 14;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const moving = (state.current?.speed ?? 0) > 0.1 ? 1.5 : 1;
    segs.current.forEach((g, i) => {
      if (!g) return;
      g.rotation.y = Math.sin(t * 2.2 * moving - i * 0.55) * 0.16;
      g.rotation.x = -0.045 + Math.sin(t * 1.3 - i * 0.4) * 0.03;
    });
  });
  const mats = useMemo(
    () =>
      Array.from({ length: N }, (_, i) => {
        const k = i / (N - 1);
        const c = new THREE.Color(CYAN).lerp(new THREE.Color(VIOLET), k);
        return new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.2 - k * 0.4, transparent: true, opacity: 0.9 - k * 0.35, toneMapped: false });
      }),
    [],
  );
  void glowMat;
  const build = (i: number): React.ReactNode => {
    if (i >= N) return null;
    const r = 0.055 * (1 - (i / N) * 0.55);
    return (
      <group ref={(g) => void (segs.current[i] = g)}>
        <mesh position={[0, 0, -0.09]} rotation={[Math.PI / 2, 0, 0]} material={mats[i]}>
          <capsuleGeometry args={[r, 0.1, 4, 8]} />
        </mesh>
        <group position={[0, 0, -0.17]}>{build(i + 1)}</group>
      </group>
    );
  };
  return <group rotation={[0.25, 0, 0]}>{build(0)}</group>;
}

export function makePantherSlots(state: React.RefObject<CreatureState>): Slots {
  return {
    torso: (r) => (
      <group>
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1.12, 1, 1]} castShadow>
          <capsuleGeometry args={[0.25, 0.95, 10, 20]} />
          <meshStandardMaterial color={DARK} metalness={0.7} roughness={0.28} />
        </mesh>
        {/* chest plate */}
        <mesh position={[0, -0.03, 0.46]} scale={[1, 0.9, 1]} castShadow>
          <sphereGeometry args={[0.27, 20, 14, 0, Math.PI * 2, 0, 1.3]} />
          <meshStandardMaterial color={PLATE} metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.12, 0.62]} rotation={[0.2, 0, 0]}>
          <boxGeometry args={[0.28, 0.22, 0.12]} />
          <meshStandardMaterial color={PLATE} metalness={0.75} roughness={0.3} />
        </mesh>
        {/* spine plates */}
        {[0.3, 0, -0.3].map((z, i) => (
          <mesh key={i} position={[0, 0.25, z]} scale={[1, 0.5, 1]}>
            <boxGeometry args={[0.26 - i * 0.03, 0.1, 0.22]} />
            <meshStandardMaterial color={DARK_HI} metalness={0.8} roughness={0.25} />
          </mesh>
        ))}
        {/* cyan energy lines */}
        {[-1, 1].map((sx) => (
          <group key={sx}>
            <mesh position={[sx * 0.27, 0.1, 0.05]}>
              <boxGeometry args={[0.012, 0.012, 0.7]} />
              <primitive object={r.glowMat} attach="material" />
            </mesh>
            <mesh position={[sx * 0.265, 0.02, -0.3]} rotation={[0, 0, sx * 0.3]}>
              <boxGeometry args={[0.012, 0.25, 0.012]} />
              <primitive object={r.glowMat} attach="material" />
            </mesh>
            {/* haunch ring */}
            <mesh position={[sx * 0.27, -0.02, -0.5]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.1, 0.015, 8, 28]} />
              <primitive object={r.glowMat} attach="material" />
            </mesh>
            {/* shoulder ring */}
            <mesh position={[sx * 0.24, 0.05, 0.5]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.09, 0.013, 8, 28]} />
              <primitive object={r.glowMat} attach="material" />
            </mesh>
          </group>
        ))}
        {/* neck glow line */}
        <mesh position={[0, 0.2, 0.62]} rotation={[-0.5, 0, 0]}>
          <boxGeometry args={[0.014, 0.014, 0.3]} />
          <primitive object={r.glowMat} attach="material" />
        </mesh>
      </group>
    ),
    head: (r) => (
      <group>
        <mesh position={[0, 0.04, 0.1]} scale={[0.92, 0.82, 1.08]} castShadow>
          <sphereGeometry args={[0.27, 28, 22]} />
          <meshStandardMaterial color={DARK} metalness={0.7} roughness={0.28} />
        </mesh>
        {/* muzzle */}
        <mesh position={[0, -0.06, 0.36]} scale={[1, 0.8, 1.15]}>
          <sphereGeometry args={[0.13, 20, 16]} />
          <meshStandardMaterial color={DARK_HI} metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.02, 0.47]} scale={[1.2, 0.8, 0.8]}>
          <sphereGeometry args={[0.04, 12, 10]} />
          <meshStandardMaterial color="#0b0c14" roughness={0.2} metalness={0.3} />
        </mesh>
        {/* brow + cheek plates */}
        {[-1, 1].map((sx) => (
          <group key={sx}>
            <mesh position={[sx * 0.15, 0.17, 0.27]} rotation={[0.4, 0, sx * -0.5]}>
              <boxGeometry args={[0.16, 0.012, 0.012]} />
              <primitive object={r.glowMat} attach="material" />
            </mesh>
            <mesh position={[sx * 0.25, -0.02, 0.12]} rotation={[0, 0, 0]} scale={[0.5, 1, 1]}>
              <sphereGeometry args={[0.07, 12, 10]} />
              <meshStandardMaterial color={PLATE} metalness={0.8} roughness={0.3} />
            </mesh>
          </group>
        ))}
        {/* eyes */}
        {[
          { sx: -1, eye: r.eyeL, lid: r.lidL },
          { sx: 1, eye: r.eyeR, lid: r.lidR },
        ].map(({ sx, eye, lid }) => (
          <group key={sx} position={[sx * 0.135, 0.09, 0.3]} rotation={[0, sx * 0.25, sx * -0.25]}>
            <group ref={eye}>
              <group ref={lid}>
                <mesh scale={[1, 0.8, 0.5]}>
                  <sphereGeometry args={[0.075, 18, 14]} />
                  <primitive object={r.eyeMat} attach="material" />
                </mesh>
                <mesh position={[0, 0, 0.03]} scale={[0.5, 1, 0.4]}>
                  <sphereGeometry args={[0.04, 10, 8]} />
                  <meshStandardMaterial color="#041b26" />
                </mesh>
                <mesh position={[0.02, 0.03, 0.05]}>
                  <sphereGeometry args={[0.013, 8, 8]} />
                  <meshBasicMaterial color="#ffffff" toneMapped={false} />
                </mesh>
              </group>
            </group>
          </group>
        ))}
        {/* jaw */}
        <group ref={r.jaw} position={[0, -0.12, 0.3]}>
          <mesh position={[0, -0.03, 0.08]} scale={[1, 0.45, 1.2]}>
            <sphereGeometry args={[0.08, 12, 10]} />
            <meshStandardMaterial color={DARK_HI} metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
        {/* ears */}
        {[
          { sx: -1, ref: r.earL },
          { sx: 1, ref: r.earR },
        ].map(({ sx, ref }) => (
          <group key={sx} ref={ref} position={[sx * 0.17, 0.27, -0.02]}>
            <mesh rotation={[-0.15, 0, 0]} castShadow>
              <coneGeometry args={[0.1, 0.22, 4]} />
              <meshStandardMaterial color={DARK} metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[0, -0.02, 0.04]} rotation={[-0.15, 0, 0]} scale={[0.6, 0.7, 0.4]}>
              <coneGeometry args={[0.1, 0.22, 4]} />
              <meshStandardMaterial color="#5a4f7a" metalness={0.4} roughness={0.5} />
            </mesh>
          </group>
        ))}
        {/* glowing antlers */}
        {[-1, 1].map((sx) => (
          <group key={sx} position={[sx * 0.1, 0.28, 0.06]}>
            <Horn sx={sx} />
          </group>
        ))}
      </group>
    ),
    upper: (side, r) => {
      const len = 0.42;
      return (
        <group>
          <mesh position={[0, -len / 2, 0]} castShadow>
            <capsuleGeometry args={[side === "rear" ? 0.1 : 0.085, len - 0.12, 6, 12]} />
            <meshStandardMaterial color={DARK} metalness={0.75} roughness={0.28} />
          </mesh>
          <mesh position={[0, -0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[side === "rear" ? 0.105 : 0.09, 0.008, 8, 22]} />
            <primitive object={r.glowMat} attach="material" />
          </mesh>
          {side === "front" && (
            <mesh position={[0, 0.02, 0]} scale={[1, 0.9, 1.1]}>
              <sphereGeometry args={[0.15, 16, 12]} />
              <meshStandardMaterial color={DARK_HI} metalness={0.8} roughness={0.28} />
            </mesh>
          )}
        </group>
      );
    },
    lower: (side, r) => (
      <group>
        <mesh>
          <sphereGeometry args={[0.07, 14, 12]} />
          <meshStandardMaterial color={PLATE} metalness={0.85} roughness={0.3} />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.075, 0.008, 8, 22]} />
          <primitive object={r.glowMat} attach="material" />
        </mesh>
        <mesh position={[0, -0.22, 0]} castShadow>
          <capsuleGeometry args={[side === "rear" ? 0.06 : 0.055, 0.3, 6, 12]} />
          <meshStandardMaterial color={DARK} metalness={0.75} roughness={0.28} />
        </mesh>
      </group>
    ),
    paw: () => (
      <group>
        <mesh position={[0, -0.025, 0.06]} scale={[1, 0.55, 1.3]} castShadow>
          <sphereGeometry args={[0.08, 14, 12]} />
          <meshStandardMaterial color="#1b1d2e" metalness={0.6} roughness={0.35} />
        </mesh>
        {[-0.03, 0, 0.03].map((x) => (
          <mesh key={x} position={[x, -0.03, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.012, 0.04, 6]} />
            <meshStandardMaterial color="#9aa0c0" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
      </group>
    ),
    tail: (r) => <Tail state={state} glowMat={r.glowMat} />,
  };
}

export default function Panther(props: { state: React.RefObject<CreatureState>; night: number; calm?: boolean; onClick?: () => void; getGroundY?: (x: number, z: number) => number }) {
  const slots = useMemo(() => makePantherSlots(props.state), [props.state]);
  return <Quadruped spec={PANTHER_SPEC} slots={slots} eyeColor="#35d3ff" glowColor={CYAN} {...props} />;
}

export type { RigRefs };
