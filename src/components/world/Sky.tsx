"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { seeded } from "@/components/jungle/rand";
import type { Palette } from "@/components/jungle/palette";

const tmp = new THREE.Object3D();

function softTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, "rgba(255,255,255,0.9)");
  gr.addColorStop(0.5, "rgba(255,255,255,0.35)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Big gradient sky, a sun glow, layered drifting clouds and soft light shafts.
export default function Sky({ p, center, calm }: { p: Palette; center: React.RefObject<THREE.Vector3>; calm: boolean }) {
  const dome = useRef<THREE.Mesh>(null);
  const clouds = useRef<THREE.InstancedMesh>(null);
  const glow = useRef<THREE.Sprite>(null);
  const shafts = useRef<THREE.Group>(null);
  const tex = useMemo(softTexture, []);
  useEffect(() => () => tex.dispose(), [tex]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } },
        vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader: "uniform vec3 top; uniform vec3 low; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.1, 0.0, 1.0); gl_FragColor = vec4(mix(low, top, pow(h,0.7)), 1.0); }",
      }),
    [],
  );
  useEffect(() => () => mat.dispose(), [mat]);

  const cloudData = useMemo(() => {
    const r = seeded(17);
    return Array.from({ length: 16 }, () => ({ a: r() * Math.PI * 2, h: 28 + r() * 30, rad: 90 + r() * 40, s: 26 + r() * 28, sp: 0.004 + r() * 0.006, o: 0.5 + r() * 0.4 }));
  }, []);

  useFrame(({ clock, camera }) => {
    const c = center.current!;
    const t = clock.elapsedTime;
    if (dome.current) dome.current.position.copy(camera.position);
    (mat.uniforms.top.value as THREE.Color).copy(p.skyTop);
    (mat.uniforms.low.value as THREE.Color).copy(p.skyLow);
    const m = clouds.current;
    if (m) {
      cloudData.forEach((cd, i) => {
        const a = cd.a + (calm ? 0 : t * cd.sp);
        tmp.position.set(c.x + Math.cos(a) * cd.rad, cd.h, c.z + Math.sin(a) * cd.rad);
        tmp.lookAt(c.x, cd.h - 8, c.z);
        tmp.scale.set(cd.s, cd.s * 0.42, 1);
        tmp.updateMatrix();
        m.setMatrixAt(i, tmp.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
      (m.material as THREE.MeshBasicMaterial).color.copy(p.skyLow).lerp(new THREE.Color("#ffffff"), 0.55 * (1 - p.night * 0.8));
      (m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - p.night * 0.75);
    }
    const dir = p.sunDir;
    if (glow.current) {
      glow.current.position.set(camera.position.x + dir.x * 140, camera.position.y + dir.y * 140, camera.position.z + dir.z * 140);
      glow.current.scale.setScalar(70);
      (glow.current.material as THREE.SpriteMaterial).color.copy(p.sunColor);
      (glow.current.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - p.night) * 0.95;
    }
    if (shafts.current) {
      shafts.current.position.set(c.x, c.y, c.z);
      shafts.current.visible = p.night < 0.7;
      shafts.current.children.forEach((ch) => ((ch as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.07 * (1 - p.night) * (0.7 + 0.3 * Math.sin(t * 0.4 + ch.id)));
    }
  });

  return (
    <>
      <mesh ref={dome} material={mat} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[220, 24, 16]} />
      </mesh>
      <sprite ref={glow} renderOrder={-9}>
        <spriteMaterial map={tex} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} toneMapped={false} />
      </sprite>
      <instancedMesh ref={clouds} args={[undefined, undefined, cloudData.length]} frustumCulled={false} renderOrder={-8}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={tex} transparent depthWrite={false} fog={false} toneMapped={false} />
      </instancedMesh>
      <group ref={shafts}>
        {[-6, 0, 5, 10].map((x, i) => (
          <mesh key={i} position={[x, 7, -4 + i * 2]} rotation={[0.2, 0.4, -0.45]}>
            <planeGeometry args={[2.6, 22]} />
            <meshBasicMaterial map={tex} color="#ffe2a8" transparent opacity={0.07} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </>
  );
}
