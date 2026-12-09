"use client";

import { useMemo } from "react";
import * as THREE from "three";
import Quadruped, { Slots, Spec } from "./Quadruped";
import type { CreatureState } from "@/lib/creature-state";

export const PANDA_SPEC: Spec = {
  legs: {
    L1: 0.25,
    L2: 0.23,
    front: { x: 0.36, y: -0.3, z: 0.34 },
    rear: { x: 0.34, y: -0.28, z: -0.36 },
    stride: 0.17,
    lift: 0.1,
    duty: 0.62,
    frontKneeForward: false,
    rearKneeForward: true,
  },
  neck: { y: 0.42, z: 0.55 },
  maxSpeed: 1.6,
  tail: { y: 0.15, z: -0.66 },
  headLimits: { yaw: 1.0, pitch: 0.5 },
  sitHeight: 0.62,
};

const CREAM = "#dcd9cf";
const CREAM_HI = "#ecebe4";
const BLACK = "#16181d";
const STEEL = "#3a3f4a";
const MINT = "#7dffd9";

function leafShape(w: number, h: number) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(w, h * 0.25, w * 0.9, h * 0.8, 0, h);
  s.bezierCurveTo(-w * 0.9, h * 0.8, -w, h * 0.25, 0, 0);
  return new THREE.ShapeGeometry(s);
}

function Leaf({ w = 0.08, h = 0.16, mat, ...rest }: { w?: number; h?: number; mat: THREE.Material } & Record<string, unknown>) {
  const geo = useMemo(() => leafShape(w, h), [w, h]);
  return <mesh geometry={geo} material={mat} {...rest} />;
}

function makeSlots(): Slots {
  return {
    torso: (r) => (
      <group>
        <mesh scale={[1, 0.95, 1.2]} castShadow>
          <sphereGeometry args={[0.6, 32, 24]} />
          <meshPhysicalMaterial color={CREAM} roughness={0.35} clearcoat={0.6} clearcoatRoughness={0.25} />
        </mesh>
        {/* dark armored shoulders / chest */}
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, 1.2, 0.95]} position={[0, 0.02, 0.02]}>
          <sphereGeometry args={[0.615, 32, 16, 0, Math.PI * 2, 0, 1.05]} />
          <meshStandardMaterial color={BLACK} metalness={0.55} roughness={0.35} />
        </mesh>
        {/* cream belly plate */}
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, 1.2, 0.95]} position={[0, -0.04, 0.03]}>
          <sphereGeometry args={[0.625, 32, 16, 0, Math.PI * 2, 0, 0.62]} />
          <meshPhysicalMaterial color={CREAM_HI} roughness={0.35} clearcoat={0.5} />
        </mesh>
        {/* glowing bamboo-leaf circuits */}
        {[
          [-0.2, 0.22, 0.58, 0.4],
          [0.22, 0.18, 0.57, -0.4],
          [-0.28, -0.1, 0.56, 0.7],
          [0.3, -0.12, 0.55, -0.7],
        ].map(([x, y, z, rz], i) => (
          <Leaf key={i} mat={r.glowMat} w={0.04} h={0.1} position={[x, y, z]} rotation={[-0.2, 0, rz]} />
        ))}
        <mesh position={[0, 0.02, 0.598]} scale={[1, 1, 0.25]}>
          <torusGeometry args={[0.09, 0.012, 8, 28]} />
          <primitive object={r.glowMat} attach="material" />
        </mesh>
        {/* rear hip glow ring */}
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * 0.58, -0.1, -0.35]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.13, 0.014, 8, 28]} />
            <primitive object={r.glowMat} attach="material" />
          </mesh>
        ))}
      </group>
    ),
    head: (r) => (
      <group>
        <mesh position={[0, 0.08, 0.12]} scale={[1.05, 0.95, 0.98]} castShadow>
          <sphereGeometry args={[0.58, 36, 28]} />
          <meshPhysicalMaterial color={CREAM} roughness={0.3} clearcoat={0.7} clearcoatRoughness={0.2} />
        </mesh>
        {/* panel seams */}
        <mesh position={[0, 0.09, 0.12]} rotation={[0, 0, 0]} scale={[1.06, 0.96, 0.99]}>
          <torusGeometry args={[0.58, 0.008, 6, 48]} />
          <meshStandardMaterial color="#9a9a94" />
        </mesh>
        <mesh position={[0, 0.1, 0.12]} rotation={[0, Math.PI / 2, 0]} scale={[0.99, 0.96, 1.05]}>
          <torusGeometry args={[0.58, 0.008, 6, 48]} />
          <meshStandardMaterial color="#9a9a94" />
        </mesh>
        {/* eye patches */}
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * 0.23, 0.1, 0.55]} rotation={[0, 0, sx * 0.55]} scale={[1, 1.35, 0.5]}>
            <sphereGeometry args={[0.17, 20, 16]} />
            <meshStandardMaterial color={BLACK} roughness={0.25} metalness={0.4} />
          </mesh>
        ))}
        {/* eyes */}
        {[
          { sx: -1, eye: r.eyeL, lid: r.lidL },
          { sx: 1, eye: r.eyeR, lid: r.lidR },
        ].map(({ sx, eye, lid }) => (
          <group key={sx} position={[sx * 0.23, 0.1, 0.6]}>
            <group ref={eye}>
              <group ref={lid}>
                <mesh scale={[1, 1.1, 0.55]}>
                  <sphereGeometry args={[0.1, 20, 16]} />
                  <primitive object={r.eyeMat} attach="material" />
                </mesh>
                <mesh position={[0, 0, 0.05]} scale={[1, 1.1, 0.4]}>
                  <sphereGeometry args={[0.045, 12, 10]} />
                  <meshStandardMaterial color="#05181a" />
                </mesh>
                <mesh position={[0.03, 0.04, 0.075]}>
                  <sphereGeometry args={[0.016, 8, 8]} />
                  <meshBasicMaterial color="#ffffff" toneMapped={false} />
                </mesh>
              </group>
            </group>
          </group>
        ))}
        {/* nose + smile */}
        <mesh position={[0, -0.04, 0.7]} scale={[1.3, 0.85, 0.9]}>
          <sphereGeometry args={[0.065, 14, 12]} />
          <meshStandardMaterial color="#08090c" roughness={0.2} metalness={0.3} />
        </mesh>
        <mesh position={[0, -0.13, 0.66]} rotation={[0, 0, Math.PI]} scale={[1, 0.6, 1]}>
          <torusGeometry args={[0.1, 0.012, 8, 20, Math.PI]} />
          <meshStandardMaterial color="#26282e" />
        </mesh>
        <group ref={r.jaw} position={[0, -0.2, 0.52]}>
          <mesh position={[0, -0.03, 0.08]} scale={[1.1, 0.5, 0.9]}>
            <sphereGeometry args={[0.09, 12, 10]} />
            <meshStandardMaterial color={CREAM} roughness={0.4} />
          </mesh>
        </group>
        {/* ears */}
        {[
          { sx: -1, ref: r.earL },
          { sx: 1, ref: r.earR },
        ].map(({ sx, ref }) => (
          <group key={sx} ref={ref} position={[sx * 0.4, 0.5, 0.0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.19, 20, 16]} />
              <meshStandardMaterial color={BLACK} metalness={0.5} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0, 0.11]} scale={[1, 1, 0.35]}>
              <sphereGeometry args={[0.13, 16, 12]} />
              <primitive object={r.glowMat} attach="material" />
            </mesh>
            <Leaf mat={GLYPH_MAT} w={0.03} h={0.09} position={[0, -0.045, 0.15]} />
          </group>
        ))}
      </group>
    ),
    upper: (side, r) => {
      const big = side === "rear";
      const len = 0.25;
      const rad = big ? 0.2 : 0.165;
      return (
        <group>
          <mesh position={[0, -len / 2 + 0.02, 0]} castShadow>
            <capsuleGeometry args={[rad, len - 0.1, 6, 14]} />
            <meshStandardMaterial color={BLACK} metalness={0.55} roughness={0.32} />
          </mesh>
          <mesh position={[0, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[rad + 0.004, 0.012, 8, 24]} />
            <primitive object={r.glowMat} attach="material" />
          </mesh>
        </group>
      );
    },
    lower: (side, r) => {
      const rad = side === "rear" ? 0.15 : 0.13;
      return (
        <group>
          <mesh>
            <sphereGeometry args={[rad + 0.03, 16, 14]} />
            <meshStandardMaterial color={STEEL} metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[rad + 0.035, 0.01, 8, 24]} />
            <primitive object={r.glowMat} attach="material" />
          </mesh>
          <mesh position={[0, -0.11, 0]} castShadow>
            <capsuleGeometry args={[rad, 0.1, 6, 14]} />
            <meshStandardMaterial color={BLACK} metalness={0.55} roughness={0.32} />
          </mesh>
        </group>
      );
    },
    paw: () => (
      <group position={[0, 0, 0]}>
        <mesh position={[0, -0.02, 0.05]} scale={[1, 0.62, 1.25]} castShadow>
          <sphereGeometry args={[0.15, 18, 14]} />
          <meshStandardMaterial color="#1b1d23" metalness={0.4} roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.075, 0.07]} scale={[1, 0.28, 1.05]}>
          <sphereGeometry args={[0.11, 14, 10]} />
          <meshStandardMaterial color="#cfcac0" roughness={0.6} />
        </mesh>
        {[-0.06, 0, 0.06].map((x) => (
          <mesh key={x} position={[x, -0.05, 0.19]} scale={[1, 0.7, 0.9]}>
            <sphereGeometry args={[0.04, 10, 8]} />
            <meshStandardMaterial color="#cfcac0" roughness={0.6} />
          </mesh>
        ))}
      </group>
    ),
    tail: () => (
      <group>
        <Leaf mat={LEAF_MAT} w={0.2} h={0.5} position={[0, 0, 0]} rotation={[-0.5, 0, 0.1]} />
        <Leaf mat={LEAF_MAT} w={0.14} h={0.34} position={[0.03, 0, 0]} rotation={[-0.15, 0.6, -0.5]} />
      </group>
    ),
  };
}

const LEAF_MAT = new THREE.MeshStandardMaterial({
  color: "#c8ffee",
  emissive: MINT,
  emissiveIntensity: 0.7,
  transparent: true,
  opacity: 0.6,
  side: THREE.DoubleSide,
  toneMapped: false,
  depthWrite: false,
});
const GLYPH_MAT = new THREE.MeshBasicMaterial({ color: "#052a22" });

export default function Panda(props: { state: React.RefObject<CreatureState>; night: number; calm?: boolean; onClick?: () => void; getGroundY?: (x: number, z: number) => number }) {
  const slots = useMemo(() => makeSlots(), []);
  return <Quadruped spec={PANDA_SPEC} slots={slots} eyeColor="#46e8d4" glowColor={MINT} {...props} />;
}
