"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { seeded } from "@/components/jungle/rand";
import type { Palette } from "@/components/jungle/palette";
import { groundY, obstacles, PATH_WIDTH, pathCurve } from "@/lib/world";
import { InstancedModel, Place, scaleTo, WithModels } from "./GardenModels";

const tmp = new THREE.Object3D();
const col = new THREE.Color();

// Individual 3D flagstones, moss, grass, flowers, bushes and boulders along the path.
export default function Pathway({ p, quality = "high" }: { p: Palette; quality?: "high" | "low" }) {
  const stones = useRef<THREE.InstancedMesh>(null);
  const moss = useRef<THREE.InstancedMesh>(null);
  const grass = useRef<THREE.InstancedMesh>(null);
  const stems = useRef<THREE.InstancedMesh>(null);
  const blooms = useRef<THREE.InstancedMesh>(null);
  const bushes = useRef<THREE.InstancedMesh>(null);
  const rocks = useRef<THREE.InstancedMesh>(null);
  const rockMoss = useRef<THREE.InstancedMesh>(null);

  const layout = useMemo(() => {
    const r = seeded(808);
    const total = pathCurve.getLength();
    const step = quality === "high" ? 0.42 : 0.6;
    const stoneList: { x: number; z: number; sx: number; sy: number; sz: number; ry: number; shade: number; mossy: boolean }[] = [];
    const grassList: { x: number; z: number; h: number; ry: number }[] = [];
    const flowerList: { x: number; z: number; h: number; c: number }[] = [];
    const bushList: { x: number; z: number; s: number }[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let d = 0; d < total; d += step) {
      const u = d / total;
      const c = pathCurve.getPointAt(u);
      const tan = pathCurve.getTangentAt(u);
      const side = new THREE.Vector3().crossVectors(tan, up).normalize();
      const across = quality === "high" ? 4 : 3;
      for (let k = 0; k < across; k++) {
        const lat = ((k + 0.5) / across - 0.5) * PATH_WIDTH + (r() - 0.5) * 0.28;
        const alongJ = (r() - 0.5) * 0.25;
        const x = c.x + side.x * lat + tan.x * alongJ;
        const z = c.z + side.z * lat + tan.z * alongJ;
        const edge = Math.abs(lat) > PATH_WIDTH * 0.32;
        stoneList.push({
          x,
          z,
          sx: 0.2 + r() * 0.2,
          sy: 0.07 + r() * 0.06,
          sz: 0.2 + r() * 0.2,
          ry: r() * 6.28,
          shade: r(),
          mossy: edge ? r() < 0.7 : r() < 0.18,
        });
      }
      // grass squeezed between stones and along the edges
      for (let k = 0; k < 3; k++) {
        const lat = (r() - 0.5) * (PATH_WIDTH + 1.2);
        grassList.push({ x: c.x + side.x * lat, z: c.z + side.z * lat, h: 0.18 + r() * 0.3, ry: r() * 6.28 });
      }
      // flowers on both sides
      if (r() < 0.55) {
        const sd = r() < 0.5 ? -1 : 1;
        const lat = sd * (PATH_WIDTH * 0.5 + 0.35 + r() * 1.4);
        flowerList.push({ x: c.x + side.x * lat, z: c.z + side.z * lat, h: 0.25 + r() * 0.3, c: Math.floor(r() * 4) });
      }
      if (r() < 0.14) {
        const sd = r() < 0.5 ? -1 : 1;
        const lat = sd * (PATH_WIDTH * 0.5 + 1.6 + r() * 2.5);
        bushList.push({ x: c.x + side.x * lat, z: c.z + side.z * lat, s: 0.5 + r() * 0.6 });
      }
    }
    return { stoneList, grassList, flowerList, bushList, rockList: obstacles.filter((o) => o.kind === "rock") };
  }, [quality]);

  useLayoutEffect(() => {
    const { stoneList, grassList, flowerList, bushList, rockList } = layout;
    const palette = ["#6b6884", "#5b5a73", "#7a7791", "#4f4e66"];
    stoneList.forEach((s, i) => {
      tmp.position.set(s.x, groundY(s.x, s.z) + 0.02 + s.sy * 0.6, s.z);
      tmp.rotation.set(0, s.ry, 0);
      tmp.scale.set(s.sx, s.sy, s.sz);
      tmp.updateMatrix();
      stones.current?.setMatrixAt(i, tmp.matrix);
      stones.current?.setColorAt(i, col.set(palette[Math.floor(s.shade * palette.length)]));
    });
    let mi = 0;
    stoneList.forEach((s) => {
      if (!s.mossy) return;
      tmp.position.set(s.x + s.sx * 0.2, groundY(s.x, s.z) + 0.02 + s.sy * 1.25, s.z + s.sz * 0.15);
      tmp.rotation.set(0, s.ry, 0);
      tmp.scale.set(s.sx * 0.75, s.sy * 0.55, s.sz * 0.65);
      tmp.updateMatrix();
      moss.current?.setMatrixAt(mi++, tmp.matrix);
    });
    if (moss.current) moss.current.count = mi;
    grassList.forEach((g, i) => {
      tmp.position.set(g.x, groundY(g.x, g.z) + g.h * 0.5, g.z);
      tmp.rotation.set((Math.sin(i) * 0.2), g.ry, Math.cos(i) * 0.2);
      tmp.scale.set(0.05, g.h, 0.05);
      tmp.updateMatrix();
      grass.current?.setMatrixAt(i, tmp.matrix);
    });
    const colors = ["#f472b6", "#a78bfa", "#22d3ee", "#fbbf24"];
    flowerList.forEach((f, i) => {
      const y = groundY(f.x, f.z);
      tmp.position.set(f.x, y + f.h * 0.5, f.z);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.set(0.02, f.h, 0.02);
      tmp.updateMatrix();
      stems.current?.setMatrixAt(i, tmp.matrix);
      tmp.position.set(f.x, y + f.h, f.z);
      tmp.scale.set(0.08, 0.06, 0.08);
      tmp.updateMatrix();
      blooms.current?.setMatrixAt(i, tmp.matrix);
      blooms.current?.setColorAt(i, col.set(colors[f.c]));
    });
    bushList.forEach((b, i) => {
      tmp.position.set(b.x, groundY(b.x, b.z) + b.s * 0.35, b.z);
      tmp.rotation.set(0, i, 0);
      tmp.scale.set(b.s, b.s * 0.7, b.s);
      tmp.updateMatrix();
      bushes.current?.setMatrixAt(i, tmp.matrix);
    });
    rockList.forEach((o, i) => {
      const y = groundY(o.x, o.z);
      tmp.position.set(o.x, y + o.r * 0.4, o.z);
      tmp.rotation.set(0.2 * i, i, 0);
      tmp.scale.set(o.r * 1.15, o.r * 0.8, o.r);
      tmp.updateMatrix();
      rocks.current?.setMatrixAt(i, tmp.matrix);
      tmp.position.set(o.x, y + o.r * 0.82, o.z);
      tmp.scale.set(o.r * 0.9, o.r * 0.3, o.r * 0.8);
      tmp.updateMatrix();
      rockMoss.current?.setMatrixAt(i, tmp.matrix);
    });
    for (const m of [stones, moss, grass, stems, blooms, bushes, rocks, rockMoss]) {
      if (m.current) {
        m.current.instanceMatrix.needsUpdate = true;
        if (m.current.instanceColor) m.current.instanceColor.needsUpdate = true;
      }
    }
  }, [layout]);

  const { stoneList, grassList, flowerList, bushList, rockList } = layout;
  const models = useMemo(() => {
    const f3: Place[] = [];
    const f4: Place[] = [];
    flowerList.forEach((f, i) => {
      const pl = { x: f.x, y: groundY(f.x, f.z), z: f.z, ry: i * 2.3, s: scaleTo(i % 2 ? "flower3" : "flower4", 0.35 + f.h * 0.7) };
      (i % 2 ? f3 : f4).push(pl);
    });
    const bush: Place[] = [];
    const bushF: Place[] = [];
    bushList.forEach((b, i) => {
      const pl = { x: b.x, y: groundY(b.x, b.z), z: b.z, ry: i * 1.9, s: scaleTo("bush", 0.5 + b.s * 0.55) };
      (i % 3 === 0 ? bushF : bush).push(pl);
    });
    const rock = rockList.map((o, i) => ({ x: o.x, y: groundY(o.x, o.z), z: o.z, ry: i * 1.3, s: scaleTo("rock", o.r * 2.2) }));
    // pebbles scattered at the path edges
    const pebble: Place[] = [];
    stoneList.forEach((s, i) => {
      if (i % 3 === 0) pebble.push({ x: s.x + 0.1, y: groundY(s.x, s.z), z: s.z - 0.1, ry: i, s: 1 + (i % 4) * 0.4 });
    });
    return { f3, f4, bush, bushF, rock, pebble };
  }, [flowerList, bushList, rockList, stoneList]);
  return (
    <group>
      <instancedMesh ref={stones} args={[undefined, undefined, stoneList.length]} receiveShadow castShadow frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial flatShading roughness={0.95} emissive="#2a2a55" emissiveIntensity={0.25 * p.night} />
      </instancedMesh>
      <instancedMesh ref={moss} args={[undefined, undefined, stoneList.length]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#3f8f4f" emissive="#14b8a6" emissiveIntensity={0.25 * p.night} flatShading roughness={1} />
      </instancedMesh>
      <instancedMesh ref={grass} args={[undefined, undefined, grassList.length]} frustumCulled={false}>
        <coneGeometry args={[1, 1, 4]} />
        <meshStandardMaterial color={p.leaf} emissive={p.leafGlow} emissiveIntensity={0.5 * p.night} flatShading />
      </instancedMesh>
      <WithModels
        fallback={
          <>
      <instancedMesh ref={stems} args={[undefined, undefined, flowerList.length]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 5]} />
        <meshStandardMaterial color="#2f9e5a" />
      </instancedMesh>
      <instancedMesh ref={blooms} args={[undefined, undefined, flowerList.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial emissive="#ffffff" emissiveIntensity={0.6 + 1.4 * p.night} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={bushes} args={[undefined, undefined, Math.max(1, bushList.length)]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color={p.leaf} emissive={p.leafGlow} emissiveIntensity={0.3 * p.night} flatShading />
      </instancedMesh>
      <instancedMesh ref={rocks} args={[undefined, undefined, Math.max(1, rockList.length)]} castShadow receiveShadow frustumCulled={false}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#555069" flatShading roughness={1} />
      </instancedMesh>
      <instancedMesh ref={rockMoss} args={[undefined, undefined, Math.max(1, rockList.length)]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#3f8f4f" emissive="#14b8a6" emissiveIntensity={0.25 * p.night} flatShading />
      </instancedMesh>
          </>
        }
      >
        <InstancedModel model="flower3" places={models.f3} />
        <InstancedModel model="flower4" places={models.f4} />
        <InstancedModel model="bush" leavesFrom="tree1" places={models.bush} />
        <InstancedModel model="bushFlowers" places={models.bushF} />
        <InstancedModel model="rock" places={models.rock} cast />
        <InstancedModel model="pebble" places={models.pebble} />
      </WithModels>
    </group>
  );
}
