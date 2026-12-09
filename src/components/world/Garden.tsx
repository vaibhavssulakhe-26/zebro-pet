"use client";

import { MeshReflectorMaterial, RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { seeded } from "@/components/jungle/rand";
import type { Palette } from "@/components/jungle/palette";
import { GARDEN, groundY } from "@/lib/world";

const tmp = new THREE.Object3D();

/* ---------------- cottage ---------------- */
function Cottage({ p, calm }: { p: Palette; calm: boolean }) {
  const { x, z } = GARDEN.cottage;
  const y = groundY(x, z);
  const smoke = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    smoke.current.forEach((m, i) => {
      if (!m) return;
      const k = ((t * 0.18 + i / 6) % 1) * (calm ? 0 : 1);
      m.position.set(Math.sin(t * 0.5 + i) * 0.25 * k + 0.9, 4.6 + k * 3.2, -0.6);
      m.scale.setScalar(0.25 + k * 0.7);
      (m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.35;
    });
  });
  const lit = 0.25 + 1.8 * p.night;
  return (
    <group position={[x, y, z]} rotation={[0, 0.9, 0]}>
      <RoundedBox args={[4.6, 2.8, 3.8]} radius={0.35} smoothness={4} position={[0, 1.4, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#e9cfa6" roughness={0.9} />
      </RoundedBox>
      {/* roof */}
      <mesh position={[0, 3.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[3.9, 1.9, 4]} />
        <meshStandardMaterial color="#b4543a" roughness={0.8} />
      </mesh>
      <RoundedBox args={[0.55, 1.5, 0.55]} radius={0.08} position={[0.9, 4.2, -0.6]} castShadow>
        <meshStandardMaterial color="#7a5a4a" roughness={1} />
      </RoundedBox>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} ref={(m) => void (smoke.current[i] = m)}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshBasicMaterial color="#e8e8ef" transparent opacity={0.3} depthWrite={false} />
        </mesh>
      ))}
      {/* door + window facing +z */}
      <mesh position={[-0.9, 0.95, 1.93]}>
        <boxGeometry args={[0.95, 1.9, 0.12]} />
        <meshStandardMaterial color="#6a4222" roughness={0.9} />
      </mesh>
      <mesh position={[-0.9, 0.95, 2.0]}>
        <sphereGeometry args={[0.06, 8, 8]} />
        <meshStandardMaterial color="#f5d36b" emissive="#f5d36b" emissiveIntensity={0.6} />
      </mesh>
      <mesh position={[1.1, 1.5, 1.93]}>
        <boxGeometry args={[1.0, 0.9, 0.1]} />
        <meshStandardMaterial color="#ffd98a" emissive="#ffb347" emissiveIntensity={lit} toneMapped={false} />
      </mesh>
      <mesh position={[1.1, 1.5, 1.99]}>
        <boxGeometry args={[1.12, 0.05, 0.06]} />
        <meshStandardMaterial color="#5a3a1c" />
      </mesh>
      <mesh position={[1.1, 1.5, 1.99]}>
        <boxGeometry args={[0.05, 1.0, 0.06]} />
        <meshStandardMaterial color="#5a3a1c" />
      </mesh>
      <mesh position={[-0.9, 0.06, 2.4]}>
        <boxGeometry args={[1.4, 0.12, 0.9]} />
        <meshStandardMaterial color="#8a8798" roughness={1} />
      </mesh>
      <pointLight position={[1.1, 1.6, 3.2]} color="#ffb347" intensity={6 * p.night + 0.4} distance={9} />
    </group>
  );
}

/* ---------------- fence, flower beds, vegetable patch ---------------- */
function Fence() {
  const posts = useRef<THREE.InstancedMesh>(null);
  const rails = useRef<THREE.InstancedMesh>(null);
  const pts = useMemo(() => {
    const out: [number, number][] = [];
    for (let i = 0; i < 8; i++) out.push([-13.5 + i * 1.3, 8.2 - i * 0.1]);
    return out;
  }, []);
  useLayoutEffect(() => {
    pts.forEach(([x, z], i) => {
      tmp.position.set(x, groundY(x, z) + 0.5, z);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.set(0.12, 1, 0.12);
      tmp.updateMatrix();
      posts.current?.setMatrixAt(i, tmp.matrix);
      if (i < pts.length - 1) {
        const [x2, z2] = pts[i + 1];
        for (const h of [0.35, 0.75]) {
          tmp.position.set((x + x2) / 2, groundY(x, z) + h, (z + z2) / 2);
          tmp.rotation.set(0, Math.atan2(x2 - x, z2 - z) + Math.PI / 2, 0);
          tmp.scale.set(0.08, 0.08, 1.3);
          tmp.updateMatrix();
          rails.current?.setMatrixAt(i * 2 + (h > 0.5 ? 1 : 0), tmp.matrix);
        }
      }
    });
    for (const m of [posts, rails]) if (m.current) m.current.instanceMatrix.needsUpdate = true;
  }, [pts]);
  return (
    <>
      <instancedMesh ref={posts} args={[undefined, undefined, pts.length]} frustumCulled={false} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#8a5f34" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={rails} args={[undefined, undefined, pts.length * 2]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#9a6c3c" roughness={1} />
      </instancedMesh>
    </>
  );
}

function Beds({ p }: { p: Palette }) {
  const blooms = useRef<THREE.InstancedMesh>(null);
  const veg = useRef<THREE.InstancedMesh>(null);
  const beds = [
    { x: -5, z: 6, w: 4, d: 1.1 },
    { x: 3.6, z: 6.6, w: 3.2, d: 1.1 },
  ];
  useLayoutEffect(() => {
    const r = seeded(321);
    const cols = ["#f472b6", "#fbbf24", "#a78bfa", "#fb7185", "#fde68a"];
    let n = 0;
    beds.forEach((b) => {
      for (let i = 0; i < 22; i++) {
        const x = b.x + (r() - 0.5) * b.w;
        const z = b.z + (r() - 0.5) * b.d;
        tmp.position.set(x, groundY(x, z) + 0.32 + r() * 0.18, z);
        tmp.rotation.set(0, 0, 0);
        tmp.scale.setScalar(0.1 + r() * 0.07);
        tmp.updateMatrix();
        blooms.current?.setMatrixAt(n, tmp.matrix);
        blooms.current?.setColorAt(n, new THREE.Color(cols[Math.floor(r() * cols.length)]));
        n++;
      }
    });
    // cabbages in rows
    let v = 0;
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 6; i++) {
        const x = GARDEN.veg.x + (i - 2.5) * 0.6;
        const z = GARDEN.veg.z + (row - 1) * 0.75;
        tmp.position.set(x, groundY(x, z) + 0.2, z);
        tmp.scale.set(0.22, 0.18, 0.22);
        tmp.updateMatrix();
        veg.current?.setMatrixAt(v, tmp.matrix);
        veg.current?.setColorAt(v, new THREE.Color(row === 1 ? "#6dbf5f" : "#8fd36a"));
        v++;
      }
    for (const m of [blooms, veg]) if (m.current) (m.current.instanceMatrix.needsUpdate = true, m.current.instanceColor && (m.current.instanceColor.needsUpdate = true));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {beds.map((b, i) => (
        <mesh key={i} position={[b.x, groundY(b.x, b.z) + 0.1, b.z]} receiveShadow>
          <boxGeometry args={[b.w + 0.3, 0.2, b.d + 0.3]} />
          <meshStandardMaterial color="#4a3326" roughness={1} />
        </mesh>
      ))}
      <instancedMesh ref={blooms} args={[undefined, undefined, 44]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial emissive="#ffffff" emissiveIntensity={0.35 + 1.1 * p.night} toneMapped={false} />
      </instancedMesh>
      <mesh position={[GARDEN.veg.x, groundY(GARDEN.veg.x, GARDEN.veg.z) + 0.08, GARDEN.veg.z]} receiveShadow>
        <boxGeometry args={[4, 0.16, 2.6]} />
        <meshStandardMaterial color="#4a3326" roughness={1} />
      </mesh>
      <instancedMesh ref={veg} args={[undefined, undefined, 18]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial flatShading />
      </instancedMesh>
    </>
  );
}

/* ---------------- swing (clickable) ---------------- */
function Swing({ onClick, calm }: { onClick?: () => void; calm: boolean }) {
  const seat = useRef<THREE.Group>(null);
  const { x, z } = GARDEN.swing;
  const y = groundY(x, z);
  useFrame(({ clock }) => {
    if (seat.current) seat.current.rotation.x = calm ? 0 : Math.sin(clock.elapsedTime * 1.2) * 0.12;
  });
  return (
    <group position={[x, y, z]} onClick={(e) => (e.stopPropagation(), onClick?.())} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s, 1.1, 0.3]} rotation={[0.25, 0, 0]}><cylinderGeometry args={[0.06, 0.07, 2.3, 6]} /><meshStandardMaterial color="#7a5230" /></mesh>
          <mesh position={[s, 1.1, -0.3]} rotation={[-0.25, 0, 0]}><cylinderGeometry args={[0.06, 0.07, 2.3, 6]} /><meshStandardMaterial color="#7a5230" /></mesh>
        </group>
      ))}
      <mesh position={[0, 2.15, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 2.2, 6]} /><meshStandardMaterial color="#6a4524" /></mesh>
      <group ref={seat} position={[0, 2.15, 0]}>
        {[-0.35, 0.35].map((s) => (
          <mesh key={s} position={[s, -0.85, 0]}><cylinderGeometry args={[0.012, 0.012, 1.7, 4]} /><meshStandardMaterial color="#d8c7a0" /></mesh>
        ))}
        <mesh position={[0, -1.7, 0]}><boxGeometry args={[0.9, 0.08, 0.35]} /><meshStandardMaterial color="#b0804a" /></mesh>
      </group>
      <mesh position={[0, 1, 0]} visible={false}><boxGeometry args={[2.4, 2.4, 1.2]} /></mesh>
    </group>
  );
}

/* ---------------- pond: reflective water, lily pads, ripples ---------------- */
function Pond({ p, quality, calm }: { p: Palette; quality: "high" | "low"; calm: boolean }) {
  const { x, z, r } = GARDEN.pond;
  const y = groundY(x, z) + 0.09;
  const pads = useRef<THREE.InstancedMesh>(null);
  const ripples = useRef<(THREE.Mesh | null)[]>([]);
  const sparkle = useRef<THREE.InstancedMesh>(null);
  const padData = useMemo(() => {
    const rr = seeded(55);
    return Array.from({ length: 9 }, () => {
      const a = rr() * 6.28;
      const d = rr() * (r - 0.5);
      return { x: Math.cos(a) * d, z: Math.sin(a) * d, s: 0.28 + rr() * 0.25, ph: rr() * 6 };
    });
  }, [r]);
  const sparks = useMemo(() => {
    const rr = seeded(56);
    return Array.from({ length: 14 }, () => ({ x: (rr() - 0.5) * r * 1.7, z: (rr() - 0.5) * r * 1.7, ph: rr() * 6 }));
  }, [r]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    padData.forEach((d, i) => {
      tmp.position.set(d.x, 0.03 + (calm ? 0 : Math.sin(t * 1.4 + d.ph) * 0.012), d.z);
      tmp.rotation.set(-Math.PI / 2, 0, d.ph);
      tmp.scale.setScalar(d.s);
      tmp.updateMatrix();
      pads.current?.setMatrixAt(i, tmp.matrix);
    });
    if (pads.current) pads.current.instanceMatrix.needsUpdate = true;
    ripples.current.forEach((m, i) => {
      if (!m) return;
      const k = ((t * 0.3 + i * 0.5) % 1.5) / 1.5;
      m.scale.setScalar(0.3 + k * 1.2);
      (m.material as THREE.MeshBasicMaterial).opacity = calm ? 0.15 : (1 - k) * 0.4;
    });
    sparks.forEach((s, i) => {
      tmp.position.set(s.x, 0.05, s.z);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.setScalar(Math.max(0.001, Math.sin(t * 2 + s.ph)) * 0.07 * (1 - p.night * 0.4));
      tmp.updateMatrix();
      sparkle.current?.setMatrixAt(i, tmp.matrix);
    });
    if (sparkle.current) sparkle.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group position={[x, y, z]}>
      {/* stone rim */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <ringGeometry args={[r - 0.05, r + 0.35, 40]} />
        <meshStandardMaterial color="#77748a" roughness={1} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[r, 48]} />
        {quality === "high" ? (
          <MeshReflectorMaterial color={p.water} blur={[260, 80]} resolution={384} mixBlur={1} mixStrength={1.5} mirror={0.8} roughness={0.35} metalness={0.2} depthScale={0} />
        ) : (
          <meshStandardMaterial color={p.water} metalness={0.7} roughness={0.15} emissive={p.water} emissiveIntensity={0.15} />
        )}
      </mesh>
      <instancedMesh ref={pads} args={[undefined, undefined, padData.length]} frustumCulled={false}>
        <circleGeometry args={[1, 14]} />
        <meshStandardMaterial color="#4fae6a" side={THREE.DoubleSide} roughness={0.8} />
      </instancedMesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => void (ripples.current[i] = m)} rotation={[-Math.PI / 2, 0, 0]} position={[(i - 1) * 0.9, 0.06, (i % 2 ? 0.6 : -0.6)]}>
          <ringGeometry args={[0.85, 1, 36]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.3} depthWrite={false} />
        </mesh>
      ))}
      <instancedMesh ref={sparkle} args={[undefined, undefined, sparks.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial color="#fff6d0" toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/* ---------------- ambient life: butterflies, birds, petals ---------------- */
function Butterflies({ center, calm, p }: { center: React.RefObject<THREE.Vector3>; calm: boolean; p: Palette }) {
  const g = useRef<THREE.Group>(null);
  const data = useMemo(() => Array.from({ length: 6 }, (_, i) => ({ a: i * 1.3, r: 3 + i * 0.9, h: 0.9 + (i % 3) * 0.4, sp: 0.35 + i * 0.07, c: ["#fb7185", "#fbbf24", "#a78bfa", "#60a5fa", "#f472b6", "#34d399"][i] })), []);
  useFrame(({ clock }) => {
    if (!g.current) return;
    g.current.visible = p.night < 0.6;
    const t = clock.elapsedTime;
    const c = center.current!;
    g.current.children.forEach((b, i) => {
      const d = data[i];
      b.position.set(c.x + Math.cos(t * d.sp + d.a) * d.r, c.y + d.h + Math.sin(t * 1.7 + d.a) * 0.3, c.z + Math.sin(t * d.sp + d.a) * d.r);
      b.rotation.y = -(t * d.sp + d.a);
      const flap = calm ? 0.6 : Math.sin(t * 18 + i) * 0.9;
      (b.children[0] as THREE.Object3D).rotation.z = 0.3 + flap;
      (b.children[1] as THREE.Object3D).rotation.z = -0.3 - flap;
    });
  });
  return (
    <group ref={g}>
      {data.map((d, i) => (
        <group key={i}>
          {[1, -1].map((s) => (
            <mesh key={s} position={[0, 0, 0]}>
              <planeGeometry args={[0.2, 0.16]} />
              <meshBasicMaterial color={d.c} side={THREE.DoubleSide} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function Birds({ center, calm, p }: { center: React.RefObject<THREE.Vector3>; calm: boolean; p: Palette }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!g.current) return;
    g.current.visible = p.night < 0.7;
    const t = clock.elapsedTime;
    const c = center.current!;
    g.current.children.forEach((b, i) => {
      const k = ((t * 0.02 + i * 0.17) % 1) * 2 - 1;
      b.position.set(c.x + k * 70, 18 + Math.sin(i * 3) * 4 + Math.sin(t + i) * 0.6, c.z - 40 - i * 6);
      b.rotation.y = Math.PI / 2;
      const f = calm ? 0.3 : Math.sin(t * 6 + i) * 0.6;
      (b.children[0] as THREE.Object3D).rotation.z = f;
      (b.children[1] as THREE.Object3D).rotation.z = -f;
    });
  });
  return (
    <group ref={g}>
      {Array.from({ length: 5 }, (_, i) => (
        <group key={i}>
          {[1, -1].map((s) => (
            <mesh key={s} position={[0, 0, s * 0.4]}>
              <planeGeometry args={[0.2, 0.9]} />
              <meshBasicMaterial color="#2b2f45" side={THREE.DoubleSide} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/* ---------------- lantern the pet carries after dark ---------------- */
export function Lantern({ pos, heading, p }: { pos: React.RefObject<THREE.Vector3>; heading: React.RefObject<number>; p: Palette }) {
  const g = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const s = pos.current!;
    const h = heading.current ?? 0;
    const on = p.night > 0.35;
    g.current.visible = on;
    const sway = Math.sin(clock.elapsedTime * 2.2) * 0.05;
    g.current.position.set(s.x + Math.sin(h + 0.9) * 0.75, s.y + 0.85 + sway, s.z + Math.cos(h + 0.9) * 0.75);
    if (light.current) light.current.intensity = on ? 9 * p.night : 0;
  });
  return (
    <group ref={g}>
      <mesh><sphereGeometry args={[0.1, 12, 10]} /><meshStandardMaterial color="#ffe3a0" emissive="#ffb347" emissiveIntensity={2.4} toneMapped={false} /></mesh>
      <mesh position={[0, 0.16, 0]}><cylinderGeometry args={[0.03, 0.08, 0.06, 8]} /><meshStandardMaterial color="#3a2b1a" /></mesh>
      <mesh position={[0, 0, 0]}><cylinderGeometry args={[0.13, 0.13, 0.26, 8, 1, true]} /><meshBasicMaterial color="#3a2b1a" wireframe /></mesh>
      <pointLight ref={light} color="#ffb869" distance={14} decay={1.6} />
    </group>
  );
}

export default function Garden({ p, calm, quality, center, onSwing }: { p: Palette; calm: boolean; quality: "high" | "low"; center: React.RefObject<THREE.Vector3>; onSwing?: () => void }) {
  return (
    <>
      <Cottage p={p} calm={calm} />
      <Fence />
      <Beds p={p} />
      <Swing onClick={onSwing} calm={calm} />
      <Pond p={p} quality={quality} calm={calm} />
      <Butterflies center={center} calm={calm} p={p} />
      <Birds center={center} calm={calm} p={p} />
    </>
  );
}
