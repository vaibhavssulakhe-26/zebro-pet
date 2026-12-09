"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { seeded } from "@/components/jungle/rand";
import type { Palette } from "@/components/jungle/palette";
import { groundY, obstacles, pathSamples } from "@/lib/world";
import { InstancedModel, Place, scaleTo, WithModels } from "./GardenModels";

const tmp = new THREE.Object3D();

function farFromPath(x: number, z: number, d: number) {
  for (let i = 0; i < pathSamples.length; i += 6) {
    const p = pathSamples[i];
    if ((p.x - x) ** 2 + (p.z - z) ** 2 < d * d) return false;
  }
  return true;
}

/* big trees: trunks plus three stacked canopies each, all instanced */
function ProceduralTrees({ p, quality = "high" }: { p: Palette; quality?: "high" | "low" }) {
  const trunks = useRef<THREE.InstancedMesh>(null);
  const c1 = useRef<THREE.InstancedMesh>(null);
  const c2 = useRef<THREE.InstancedMesh>(null);
  const c3 = useRef<THREE.InstancedMesh>(null);
  const trees = useMemo(() => obstacles.filter((o) => o.kind === "tree").slice(0, quality === "high" ? 999 : 60), [quality]);
  useLayoutEffect(() => {
    trees.forEach((t, i) => {
      const y = groundY(t.x, t.z);
      tmp.rotation.set(0, i, 0);
      tmp.position.set(t.x, y + t.h / 2, t.z);
      tmp.scale.set(t.s, t.h, t.s);
      tmp.updateMatrix();
      trunks.current?.setMatrixAt(i, tmp.matrix);
      [c1, c2, c3].forEach((c, k) => {
        tmp.position.set(t.x + Math.sin(i + k) * 0.35, y + t.h * (0.8 + k * 0.13), t.z + Math.cos(i + k) * 0.3);
        const sc = (2.6 - k * 0.5) * t.s;
        tmp.scale.set(sc, sc * 0.65, sc);
        tmp.updateMatrix();
        c.current?.setMatrixAt(i, tmp.matrix);
      });
    });
    for (const m of [trunks, c1, c2, c3]) if (m.current) m.current.instanceMatrix.needsUpdate = true;
  }, [trees]);
  return (
    <>
      <instancedMesh ref={trunks} args={[undefined, undefined, trees.length]} frustumCulled={false} castShadow>
        <cylinderGeometry args={[0.3, 0.46, 1, 8]} />
        <meshStandardMaterial color={p.trunk} roughness={1} />
      </instancedMesh>
      {[c1, c2, c3].map((ref, k) => (
        <instancedMesh key={k} ref={ref} args={[undefined, undefined, trees.length]} frustumCulled={false} castShadow={k === 0}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color={p.leaf} emissive={p.leafGlow} emissiveIntensity={0.3 * p.night} flatShading roughness={0.95} />
        </instancedMesh>
      ))}
    </>
  );
}

export function ForestTrees({ p, quality = "high" }: { p: Palette; quality?: "high" | "low" }) {
  const groups = useMemo(() => {
    const trees = obstacles.filter((o) => o.kind === "tree").slice(0, quality === "high" ? 999 : 60);
    const g: Record<"tree1" | "tree3" | "treeDead" | "treeTwisted", Place[]> = { tree1: [], tree3: [], treeDead: [], treeTwisted: [] };
    trees.forEach((t, i) => {
      const y = groundY(t.x, t.z);
      const ry = i * 1.7;
      const k = i % 9 === 0 ? "treeTwisted" : i % 7 === 0 ? "treeDead" : i % 2 ? "tree1" : "tree3";
      const target = k === "treeTwisted" ? 12 + (i % 3) : k === "treeDead" ? 6 + (i % 3) : t.h * 1.1;
      g[k].push({ x: t.x, y, z: t.z, ry, s: scaleTo(k, target) });
    });
    return g;
  }, [quality]);
  return (
    <WithModels fallback={<ProceduralTrees p={p} quality={quality} />}>
      <InstancedModel model="tree1" places={groups.tree1} cast />
      <InstancedModel model="tree3" places={groups.tree3} cast />
      <InstancedModel model="treeDead" places={groups.treeDead} cast />
      <InstancedModel model="treeTwisted" places={groups.treeTwisted} cast />
    </WithModels>
  );
}

/* understory: ferns and glowing mushrooms between the trees */
function ProceduralUnderstory({ p, quality = "high" }: { p: Palette; quality?: "high" | "low" }) {
  const ferns = useRef<THREE.InstancedMesh>(null);
  const caps = useRef<THREE.InstancedMesh>(null);
  const FERNS = quality === "high" ? 520 : 220;
  const SHROOMS = quality === "high" ? 70 : 30;
  useLayoutEffect(() => {
    const r = seeded(31);
    let n = 0;
    let guard = 0;
    while (n < FERNS && guard++ < 6000) {
      const x = (r() - 0.5) * 90;
      const z = 12 - r() * 70;
      if (!farFromPath(x, z, 2.2)) continue;
      const y = groundY(x, z);
      const ang = r() * 6.28;
      tmp.position.set(x, y + 0.3, z);
      tmp.rotation.set(Math.sin(ang) * 0.8, ang, -Math.cos(ang) * 0.8);
      tmp.scale.set(0.12, 0.7 + r() * 0.6, 0.05);
      tmp.updateMatrix();
      ferns.current?.setMatrixAt(n++, tmp.matrix);
    }
    if (ferns.current) ferns.current.count = n;
    let m = 0;
    guard = 0;
    while (m < SHROOMS && guard++ < 3000) {
      const x = (r() - 0.5) * 70;
      const z = 10 - r() * 60;
      if (!farFromPath(x, z, 2.6)) continue;
      const s = 0.1 + r() * 0.16;
      tmp.position.set(x, groundY(x, z) + s * 0.6, z);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.set(s * 1.4, s, s * 1.4);
      tmp.updateMatrix();
      caps.current?.setMatrixAt(m++, tmp.matrix);
    }
    if (caps.current) caps.current.count = m;
    for (const k of [ferns, caps]) if (k.current) k.current.instanceMatrix.needsUpdate = true;
  }, [FERNS, SHROOMS]);
  return (
    <>
      <instancedMesh ref={ferns} args={[undefined, undefined, FERNS]} frustumCulled={false}>
        <coneGeometry args={[1, 1, 4]} />
        <meshStandardMaterial color={p.leaf} emissive={p.leafGlow} emissiveIntensity={0.5 * p.night + 0.05} flatShading />
      </instancedMesh>
      <instancedMesh ref={caps} args={[undefined, undefined, SHROOMS]} frustumCulled={false}>
        <sphereGeometry args={[1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#a78bfa" emissive="#c084fc" emissiveIntensity={0.9 + 1.5 * p.night} toneMapped={false} />
      </instancedMesh>
    </>
  );
}

export function Understory({ p, quality = "high" }: { p: Palette; quality?: "high" | "low" }) {
  const ferns = useMemo(() => {
    const r = seeded(31);
    const out: Place[] = [];
    let guard = 0;
    const want = quality === "high" ? 170 : 70;
    while (out.length < want && guard++ < 6000) {
      const x = (r() - 0.5) * 90;
      const z = 12 - r() * 70;
      if (!farFromPath(x, z, 2.2)) continue;
      out.push({ x, y: groundY(x, z), z, ry: r() * 6.28, s: 0.3 + r() * 0.35 });
    }
    return out;
  }, [quality]);
  return (
    <WithModels fallback={<ProceduralUnderstory p={p} quality={quality} />}>
      <InstancedModel model="fern" places={ferns} />
      <MushroomsOnly p={p} quality={quality} />
    </WithModels>
  );
}

/* leaves drifting down around the pet */
export function DriftingLeaves({ center, p, count = 48, calm }: { center: React.RefObject<THREE.Vector3>; p: Palette; count?: number; calm: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => {
    const r = seeded(404);
    return Array.from({ length: count }, () => ({ x: (r() - 0.5) * 22, z: (r() - 0.5) * 22, y: r() * 7, v: 0.2 + r() * 0.35, ph: r() * 6, sp: 0.5 + r() * 1.2 }));
  }, [count]);
  useFrame(({ clock }, dt) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    const c = center.current!;
    seeds.forEach((s, i) => {
      if (!calm) s.y -= s.v * dt;
      if (s.y < 0) s.y = 7;
      tmp.position.set(c.x + s.x + Math.sin(t * s.sp + s.ph) * 0.8, c.y + s.y, c.z + s.z + Math.cos(t * s.sp * 0.8 + s.ph) * 0.8);
      tmp.rotation.set(t * s.sp + s.ph, s.ph + t * 0.4, 0);
      tmp.scale.setScalar(0.12);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <planeGeometry args={[1, 1.6]} />
      <meshStandardMaterial color={p.leaf} emissive={p.leafGlow} emissiveIntensity={0.4 + 0.5 * p.night} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

/* fireflies that hover around the pet and drift toward the cursor */
export function FireflyCloud({ center, p, count = 30, calm }: { center: React.RefObject<THREE.Vector3>; p: Palette; count?: number; calm: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const { camera, pointer } = useThree();
  const data = useMemo(() => {
    const r = seeded(99);
    return Array.from({ length: count }, () => ({
      base: new THREE.Vector3((r() - 0.5) * 16, 0.5 + r() * 3.2, (r() - 0.5) * 16),
      cur: new THREE.Vector3(),
      phase: r() * 6.28,
      speed: 0.4 + r() * 0.6,
      aff: 0.1 + r() * 0.4,
      init: false,
    }));
  }, [count]);
  const target = useMemo(() => new THREE.Vector3(), []);
  const ray = useMemo(() => new THREE.Vector3(), []);
  const want = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }, dt) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    const c = center.current!;
    ray.set(pointer.x, pointer.y, 0.5).unproject(camera).sub(camera.position).normalize();
    const dist = camera.position.distanceTo(c);
    target.copy(camera.position).addScaledVector(ray, dist).sub(c); // cursor in pet-relative space
    data.forEach((f, i) => {
      want.set(
        f.base.x + Math.sin(t * f.speed + f.phase) * 0.7,
        f.base.y + Math.cos(t * f.speed * 1.3 + f.phase) * 0.35,
        f.base.z + Math.sin(t * f.speed * 0.7 + f.phase * 2) * 0.6,
      );
      if (!calm) want.lerp(target, f.aff * 0.45);
      if (!f.init) (f.cur.copy(want), (f.init = true));
      f.cur.lerp(want, Math.min(1, dt * 1.5));
      tmp.position.set(c.x + f.cur.x, c.y + Math.max(0.3, f.cur.y), c.z + f.cur.z);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.setScalar(0.7 + Math.sin(t * 3 + f.phase) * 0.3);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[0.05, 8, 8]} />
      <meshBasicMaterial color="#fde68a" transparent opacity={0.3 + 0.7 * p.night} toneMapped={false} />
    </instancedMesh>
  );
}

function MushroomsOnly({ p, quality = "high" }: { p: Palette; quality?: "high" | "low" }) {
  const caps = useRef<THREE.InstancedMesh>(null);
  const N = quality === "high" ? 70 : 30;
  useLayoutEffect(() => {
    const r = seeded(32);
    let m = 0;
    let guard = 0;
    while (m < N && guard++ < 3000) {
      const x = (r() - 0.5) * 70;
      const z = 10 - r() * 60;
      if (!farFromPath(x, z, 2.6)) continue;
      const sc = 0.1 + r() * 0.16;
      tmp.position.set(x, groundY(x, z) + sc * 0.6, z);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.set(sc * 1.4, sc, sc * 1.4);
      tmp.updateMatrix();
      caps.current?.setMatrixAt(m++, tmp.matrix);
    }
    if (caps.current) {
      caps.current.count = m;
      caps.current.instanceMatrix.needsUpdate = true;
    }
  }, [N]);
  return (
    <instancedMesh ref={caps} args={[undefined, undefined, N]} frustumCulled={false}>
      <sphereGeometry args={[1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial color="#a78bfa" emissive="#c084fc" emissiveIntensity={0.9 + 1.5 * p.night} toneMapped={false} />
    </instancedMesh>
  );
}
