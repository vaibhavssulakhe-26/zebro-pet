"use client";

import { useAnimations, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CreatureState } from "@/lib/creature-state";

export const PANDA_GLB = "/models/panda.glb";

// Optional hand-made model. Dropped into public/models/panda.glb it replaces the procedural panda.
// It is scaled to a fixed height, sat on the ground, animated with whatever clips it ships with,
// and given breathing, blinking-free idle motion and head-follow when a head bone exists.
export default function GltfPanda({ state, getGroundY }: { state: React.RefObject<CreatureState>; getGroundY?: (x: number, z: number) => number }) {
  const gltf = useGLTF(PANDA_GLB);
  const root = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const { actions } = useAnimations(gltf.animations, inner);
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  const head = useMemo(() => {
    let h: THREE.Object3D | null = null;
    scene.traverse((o) => {
      if (!h && /head/i.test(o.name)) h = o;
    });
    return h as THREE.Object3D | null;
  }, [scene]);
  const fit = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const k = 1.15 / Math.max(size.y, 1e-3);
    const c = box.getCenter(new THREE.Vector3());
    return { k, off: new THREE.Vector3(-c.x * k, -box.min.y * k, -c.z * k) };
  }, [scene]);
  const current = useRef<string | null>(null);
  const names = useMemo(() => Object.keys(actions), [actions]);
  const pick = (re: RegExp) => names.find((n) => re.test(n)) ?? null;

  useEffect(() => () => void gltf.scene, [gltf]);

  useFrame(({ clock }, dt) => {
    const s = state.current!;
    const g = root.current;
    if (!g) return;
    g.position.copy(s.pos);
    if (getGroundY) g.position.y = getGroundY(s.pos.x, s.pos.z);
    g.rotation.y = s.heading;
    const want = s.speed > 0.15 ? pick(/walk|run/i) ?? pick(/idle/i) : pick(/idle|stand|breath/i);
    if (want && want !== current.current) {
      actions[current.current ?? ""]?.fadeOut(0.25);
      actions[want]?.reset().fadeIn(0.25).play();
      current.current = want;
    }
    const t = clock.elapsedTime;
    if (inner.current) inner.current.scale.setScalar(fit.k * (1 + Math.sin(t * 1.9) * 0.012));
    if (head && s.look) {
      const local = head.parent!.worldToLocal(s.look.clone());
      const yaw = THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -0.9, 0.9);
      head.rotation.y = THREE.MathUtils.damp(head.rotation.y, yaw, 6, dt);
    }
  });

  return (
    <group ref={root}>
      <group ref={inner} position={fit.off.toArray()} scale={fit.k}>
        <primitive object={scene} />
      </group>
    </group>
  );
}
