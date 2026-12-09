"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { seeded } from "./rand";
import type { Palette } from "./palette";

const tmp = new THREE.Object3D();

/* ---------- camera with soft parallax on pointer move ---------- */
export function Rig({ calm, base = [0, 1.8, 7.6] as [number, number, number] }: { calm: boolean; base?: [number, number, number] }) {
  const { camera, pointer } = useThree();
  useFrame((_, dt) => {
    const k = calm ? 0 : 1;
    const tx = base[0] + pointer.x * 0.9 * k;
    const ty = base[1] + pointer.y * 0.3 * k;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, tx, 3, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, ty, 3, dt);
    camera.position.z = base[2];
    camera.lookAt(0, 1.5, 0);
  });
  return null;
}

/* ---------- trees (trunks + leafy canopies) ---------- */
export function Trees({ p, count = 16 }: { p: Palette; count?: number }) {
  const spots = useMemo(() => {
    const r = seeded(11);
    return Array.from({ length: count }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      return {
        x: side * (3.2 + r() * 8),
        z: -2 - r() * 13,
        h: 5 + r() * 4,
        s: 0.8 + r() * 0.7,
      };
    });
  }, [count]);

  return (
    <>
      {spots.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]}>
          <mesh position={[0, t.h / 2, 0]}>
            <cylinderGeometry args={[0.22 * t.s, 0.38 * t.s, t.h, 7]} />
            <meshStandardMaterial color={p.trunk} roughness={1} />
          </mesh>
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[Math.sin(k * 2) * 0.5, t.h - 0.2 + k * 0.9, Math.cos(k * 2) * 0.4]} scale={[1.7 - k * 0.3, 1.1, 1.7 - k * 0.3].map((v) => v * t.s) as [number, number, number]}>
              <icosahedronGeometry args={[1, 1]} />
              <meshStandardMaterial color={p.leaf} emissive={p.leafGlow} emissiveIntensity={0.25 * p.night} flatShading roughness={0.9} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

/* ---------- ferns (one instanced mesh of leaf blades) ---------- */
export function Ferns({ p, clusters = 26 }: { p: Palette; clusters?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const BLADES = 6;
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const r = seeded(5);
    let n = 0;
    for (let c = 0; c < clusters; c++) {
      const side = c % 2 ? 1 : -1;
      const cx = side * (1.8 + r() * 6);
      const cz = -3 + r() * 6.5;
      for (let b = 0; b < BLADES; b++) {
        const ang = (b / BLADES) * Math.PI * 2 + r();
        tmp.position.set(cx + Math.cos(ang) * 0.15, 0.35, cz + Math.sin(ang) * 0.15);
        tmp.rotation.set(Math.sin(ang) * 0.9, 0, -Math.cos(ang) * 0.9);
        tmp.scale.set(0.12, 0.9 + r() * 0.5, 0.05);
        tmp.updateMatrix();
        m.setMatrixAt(n++, tmp.matrix);
      }
    }
    m.instanceMatrix.needsUpdate = true;
  }, [clusters]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, clusters * BLADES]}>
      <coneGeometry args={[1, 1, 4]} />
      <meshStandardMaterial color={p.leaf} emissive={p.leafGlow} emissiveIntensity={0.35 * p.night} flatShading />
    </instancedMesh>
  );
}

/* ---------- ground + glowing mushrooms ---------- */
export function Ground({ p }: { p: Palette }) {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -6]}>
        <circleGeometry args={[34, 40]} />
        <meshStandardMaterial color={p.ground} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0.3]}>
        <circleGeometry args={[3.4, 40]} />
        <meshStandardMaterial color={p.ground.clone().offsetHSL(0, 0, 0.05)} roughness={1} />
      </mesh>
    </>
  );
}

/* ---------- pond with ripples ---------- */
export function Pond({ p, calm }: { p: Palette; calm: boolean }) {
  const r1 = useRef<THREE.Mesh>(null);
  const r2 = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (calm) return;
    const t = clock.elapsedTime;
    for (const [m, off] of [[r1.current, 0], [r2.current, 1.5]] as const) {
      if (!m) continue;
      const k = ((t * 0.5 + off) % 3) / 3;
      m.scale.setScalar(0.3 + k * 0.9);
      (m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.5;
    }
  });
  return (
    <group position={[4.1, 0.02, 1.7]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <circleGeometry args={[1.4, 36]} />
        <meshStandardMaterial color={p.water} emissive={p.water} emissiveIntensity={0.15 + 0.4 * p.night} metalness={0.6} roughness={0.15} />
      </mesh>
      {[r1, r2].map((ref, i) => (
        <mesh key={i} ref={ref} position={[0.1, 0.1, 0.01]}>
          <ringGeometry args={[0.9, 1, 36]} />
          <meshBasicMaterial color="#e0f7ff" transparent opacity={0.4} />
        </mesh>
      ))}
      {[[0.5, -0.4, 0.22], [-0.6, 0.3, 0.18], [0.1, 0.7, 0.15]].map(([x, y, r], i) => (
        <mesh key={i} position={[x, y, 0.02]}>
          <circleGeometry args={[r, 12]} />
          <meshStandardMaterial color="#3fae66" />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- glowing flowers you can tap ---------- */
const FLOWER_SPOTS: [number, number][] = [
  [-4.2, 1.6], [-3.1, 2.4], [-2.2, 1.2], [-1.4, 2.6], [1.5, 2.7], [2.3, 1.2], [-5.3, 0.4], [5.6, 3.2],
];
const FLOWER_COLORS = ["#f472b6", "#a78bfa", "#22d3ee", "#fbbf24"];

export function Flowers({ p, onPick }: { p: Palette; onPick?: (i: number) => void }) {
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const refs = useRef<(THREE.Group | null)[]>([]);

  useFrame((_, dt) => {
    refs.current.forEach((g, i) => {
      if (!g) return;
      const target = picked[i] ? 0.001 : 1;
      g.scale.setScalar(THREE.MathUtils.damp(g.scale.x, target, 8, dt));
    });
  });

  return (
    <>
      {FLOWER_SPOTS.map(([x, z], i) => {
        const col = FLOWER_COLORS[i % FLOWER_COLORS.length];
        return (
          <group
            key={i}
            ref={(g) => {
              refs.current[i] = g;
            }}
            position={[x, 0, z]}
            onClick={(e) => {
              e.stopPropagation();
              if (picked[i]) return;
              setPicked((s) => ({ ...s, [i]: true }));
              setTimeout(() => setPicked((s) => ({ ...s, [i]: false })), 25_000);
              onPick?.(i);
            }}
            onPointerOver={() => (document.body.style.cursor = "pointer")}
            onPointerOut={() => (document.body.style.cursor = "")}
          >
            <mesh position={[0, 0.3, 0]}>
              <cylinderGeometry args={[0.025, 0.035, 0.6, 6]} />
              <meshStandardMaterial color="#2f9e5a" />
            </mesh>
            {[0, 1, 2, 3, 4].map((k) => (
              <mesh key={k} position={[Math.cos((k / 5) * 6.28) * 0.14, 0.64, Math.sin((k / 5) * 6.28) * 0.14]}>
                <sphereGeometry args={[0.09, 10, 10]} />
                <meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.7 + 1.6 * p.night} toneMapped={false} />
              </mesh>
            ))}
            <mesh position={[0, 0.64, 0]}>
              <sphereGeometry args={[0.07, 10, 10]} />
              <meshStandardMaterial color="#fff7ae" emissive="#fff7ae" emissiveIntensity={1 + p.night} toneMapped={false} />
            </mesh>
            {/* generous invisible hit area for touch */}
            <mesh position={[0, 0.5, 0]} visible={false}>
              <sphereGeometry args={[0.45, 8, 8]} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

/* ---------- fireflies that drift toward the cursor ---------- */
export function Fireflies({ p, count = 28, calm }: { p: Palette; count?: number; calm: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const { camera, pointer } = useThree();
  const data = useMemo(() => {
    const r = seeded(99);
    return Array.from({ length: count }, () => ({
      base: new THREE.Vector3(-7 + r() * 14, 0.5 + r() * 3, -5 + r() * 8),
      cur: new THREE.Vector3(),
      phase: r() * 6.28,
      speed: 0.4 + r() * 0.6,
      affinity: 0.15 + r() * 0.5,
      init: false,
    }));
  }, [count]);
  const target = useMemo(() => new THREE.Vector3(), []);
  const ray = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }, dt) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    // cursor position on a plane in front of the pet
    ray.set(pointer.x, pointer.y, 0.5).unproject(camera).sub(camera.position).normalize();
    const dist = (2 - camera.position.z) / ray.z;
    target.copy(camera.position).addScaledVector(ray, dist);

    data.forEach((f, i) => {
      const wander = tmp.position.set(
        f.base.x + Math.sin(t * f.speed + f.phase) * 0.6,
        f.base.y + Math.cos(t * f.speed * 1.3 + f.phase) * 0.35,
        f.base.z + Math.sin(t * f.speed * 0.7 + f.phase * 2) * 0.5,
      );
      const k = calm ? 0 : f.affinity;
      const dx = wander.x + (target.x - wander.x) * k;
      const dy = wander.y + (target.y - wander.y) * k;
      const dz = wander.z + (target.z - wander.z) * k * 0.5;
      if (!f.init) {
        f.cur.set(dx, dy, dz);
        f.init = true;
      }
      f.cur.x += (dx - f.cur.x) * Math.min(1, dt * 1.6);
      f.cur.y += (dy - f.cur.y) * Math.min(1, dt * 1.6);
      f.cur.z += (dz - f.cur.z) * Math.min(1, dt * 1.6);
      tmp.position.copy(f.cur);
      tmp.scale.setScalar(0.7 + Math.sin(t * 3 + f.phase) * 0.3);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[0.05, 8, 8]} />
      <meshBasicMaterial color="#fde68a" transparent opacity={0.35 + 0.65 * p.night} toneMapped={false} />
    </instancedMesh>
  );
}

/* ---------- furniture: food bowl, charging pad, ball ---------- */
export function useHover() {
  return {
    onPointerOver: () => (document.body.style.cursor = "pointer"),
    onPointerOut: () => (document.body.style.cursor = ""),
  };
}

export function Bowl({ onClick, full }: { onClick?: () => void; full: boolean }) {
  const hover = useHover();
  return (
    <group position={[-2.6, 0, 1.3]} onClick={(e) => (e.stopPropagation(), onClick?.())} {...hover}>
      <mesh position={[0, 0.16, 0]}>
        <cylinderGeometry args={[0.5, 0.34, 0.32, 20]} />
        <meshStandardMaterial color="#f97316" roughness={0.5} />
      </mesh>
      {full && (
        <mesh position={[0, 0.34, 0]}>
          <sphereGeometry args={[0.4, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#86efac" emissive="#22c55e" emissiveIntensity={0.6} />
        </mesh>
      )}
    </group>
  );
}

export function Station({ onClick, eye }: { onClick?: () => void; eye: string }) {
  const hover = useHover();
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ring.current) (ring.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.2 + Math.sin(clock.elapsedTime * 3) * 0.6;
  });
  return (
    <group position={[2.6, 0, 1.3]} onClick={(e) => (e.stopPropagation(), onClick?.())} {...hover}>
      <mesh position={[0, 0.07, 0]}>
        <cylinderGeometry args={[0.6, 0.65, 0.14, 24]} />
        <meshStandardMaterial color="#1b2447" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh ref={ring} position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.35, 0.48, 32]} />
        <meshStandardMaterial color={eye} emissive={eye} emissiveIntensity={1.4} toneMapped={false} />
      </mesh>
      <mesh position={[0.5, 0.55, -0.1]}>
        <boxGeometry args={[0.12, 0.9, 0.12]} />
        <meshStandardMaterial color="#27305f" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0.5, 1.05, -0.1]}>
        <sphereGeometry args={[0.1, 12, 12]} />
        <meshStandardMaterial color="#fde047" emissive="#fde047" emissiveIntensity={2} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function Ball({ onClick, refObj }: { onClick?: () => void; refObj: React.RefObject<THREE.Group | null> }) {
  const hover = useHover();
  return (
    <group ref={refObj} position={[1.2, 0.3, 2.2]} onClick={(e) => (e.stopPropagation(), onClick?.())} {...hover}>
      <mesh>
        <sphereGeometry args={[0.28, 18, 18]} />
        <meshStandardMaterial color="#f472b6" emissive="#f472b6" emissiveIntensity={0.7} roughness={0.35} />
      </mesh>
      <mesh rotation={[0.5, 0, 0.3]}>
        <torusGeometry args={[0.28, 0.025, 6, 24]} />
        <meshStandardMaterial color="#fff" />
      </mesh>
    </group>
  );
}


/* ---------- a big instanced forest for the explore map ---------- */
export function Forest({ p, count = 90, inner = 20, outer = 42 }: { p: Palette; count?: number; inner?: number; outer?: number }) {
  const trunks = useRef<THREE.InstancedMesh>(null);
  const crowns = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const r = seeded(321);
    for (let i = 0; i < count; i++) {
      const ang = r() * Math.PI * 2;
      const rad = inner + r() * (outer - inner);
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      const h = 5 + r() * 5;
      const s = 0.8 + r() * 0.8;
      tmp.position.set(x, h / 2, z);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.set(s, h, s);
      tmp.updateMatrix();
      trunks.current?.setMatrixAt(i, tmp.matrix);
      tmp.position.set(x, h + 0.4, z);
      tmp.scale.set(2.2 * s, 1.5 * s, 2.2 * s);
      tmp.updateMatrix();
      crowns.current?.setMatrixAt(i, tmp.matrix);
    }
    if (trunks.current) trunks.current.instanceMatrix.needsUpdate = true;
    if (crowns.current) crowns.current.instanceMatrix.needsUpdate = true;
  }, [count, inner, outer]);
  return (
    <>
      <instancedMesh ref={trunks} args={[undefined, undefined, count]} frustumCulled={false}>
        <cylinderGeometry args={[0.28, 0.42, 1, 7]} />
        <meshStandardMaterial color={p.trunk} roughness={1} />
      </instancedMesh>
      <instancedMesh ref={crowns} args={[undefined, undefined, count]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color={p.leaf} emissive={p.leafGlow} emissiveIntensity={0.3 * p.night} flatShading />
      </instancedMesh>
    </>
  );
}

/* ---------- scattered grass tufts so movement reads on the open map ---------- */
export function Tufts({ p, count = 260, radius = 26 }: { p: Palette; count?: number; radius?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const r = seeded(77);
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * radius;
      tmp.position.set(Math.cos(a) * d, 0.25, Math.sin(a) * d);
      tmp.rotation.set((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5);
      tmp.scale.set(0.1, 0.5 + r() * 0.5, 0.1);
      tmp.updateMatrix();
      ref.current?.setMatrixAt(i, tmp.matrix);
    }
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [count, radius]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <coneGeometry args={[1, 1, 4]} />
      <meshStandardMaterial color={p.leaf} emissive={p.leafGlow} emissiveIntensity={0.8 * p.night + 0.05} flatShading />
    </instancedMesh>
  );
}
