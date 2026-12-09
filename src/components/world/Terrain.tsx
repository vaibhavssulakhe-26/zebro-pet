"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { groundY } from "@/lib/world";
import { seeded } from "@/components/jungle/rand";
import type { Palette } from "@/components/jungle/palette";

export default function Terrain({ p, onGround }: { p: Palette; onGround?: (e: any) => void }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(170, 170, 120, 120);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const rnd = seeded(5);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = groundY(x, z);
      pos.setY(i, y);
      const v = 0.85 + rnd() * 0.3 + y * 0.05;
      colors[i * 3] = v;
      colors[i * 3 + 1] = v;
      colors[i * 3 + 2] = v;
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} receiveShadow onClick={onGround} name="terrain">
      <meshStandardMaterial polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={2} vertexColors color={p.ground} emissive={p.ground} emissiveIntensity={0.35 * p.night} roughness={1} />
    </mesh>
  );
}
