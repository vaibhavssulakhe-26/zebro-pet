"use client";

import { useAnimations, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CreatureState } from "@/lib/creature-state";

export const PANDA_GLB = "/models/panda.glb";

type Role = "idle" | "walk" | "run" | "sit" | "sleep";

// Which clip plays for which role. First match wins; a missing role falls back (see below).
const PATTERNS: Record<Role, RegExp> = {
  idle: /idle|stand|breath|rest|default/i,
  walk: /walk/i,
  run: /run|gallop|trot|sprint/i,
  sit: /sit/i,
  sleep: /sleep|lie|lay|nap|rest_?pose/i,
};

export function mapClips(names: string[]): Partial<Record<Role, string>> {
  const used = new Set<string>();
  const out: Partial<Record<Role, string>> = {};
  // match the specific roles first so "rest" doesn't steal "sleep"
  for (const role of ["sleep", "sit", "run", "walk", "idle"] as Role[]) {
    const hit = names.find((n) => !used.has(n) && PATTERNS[role].test(n));
    if (hit) {
      out[role] = hit;
      used.add(hit);
    }
  }
  if (!out.idle) out.idle = names.find((n) => !used.has(n)) ?? names[0];
  return out;
}

// The hand-made panda. Scaled to a fixed height and sat on the ground, animated with whatever clips
// it ships with, plus breathing, head-follow and (if it has a blink morph target) blinking.
export default function GltfPanda({ state, getGroundY }: { state: React.RefObject<CreatureState>; getGroundY?: (x: number, z: number) => number }) {
  const gltf = useGLTF(PANDA_GLB, "/draco/");
  const root = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  const { actions, names } = useAnimations(gltf.animations, inner);
  const clips = useMemo(() => mapClips(names), [names]);
  const current = useRef<string | null>(null);
  const pose = useRef({ drop: 0, tilt: 0 });
  const blink = useRef({ next: 2, until: 0 });

  useEffect(() => {
    // so you can see what the file contains and how it was mapped
    console.info("[panda.glb] clips:", names.length ? names.join(", ") : "(none)", "→ mapped:", clips);
  }, [names, clips]);

  const head = useMemo(() => {
    let h: THREE.Object3D | null = null;
    scene.traverse((o) => {
      if (!h && /head/i.test(o.name)) h = o;
    });
    return h as THREE.Object3D | null;
  }, [scene]);
  const blinkMeshes = useMemo(() => {
    const out: { mesh: THREE.Mesh; idx: number[] }[] = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      const dict = m.morphTargetDictionary;
      if (m.isMesh && dict) {
        const idx = Object.keys(dict).filter((k) => /blink/i.test(k)).map((k) => dict[k]);
        if (idx.length) out.push({ mesh: m, idx });
      }
    });
    return out;
  }, [scene]);
  const fit = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const k = 1.15 / Math.max(size.y, 1e-3);
    const c = box.getCenter(new THREE.Vector3());
    return { k, off: new THREE.Vector3(-c.x * k, -box.min.y * k, -c.z * k) };
  }, [scene]);

  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const s = state.current!;
    const g = root.current;
    if (!g) return;
    g.position.copy(s.pos);
    if (getGroundY) g.position.y = getGroundY(s.pos.x, s.pos.z);
    g.rotation.y = s.heading;

    // pick a clip for the current state, falling back when the file lacks one
    let want: string | undefined;
    let fakeSit = false;
    let fakeSleep = false;
    if (s.posture === "sleep") {
      want = clips.sleep ?? clips.sit ?? clips.idle;
      fakeSleep = !clips.sleep;
    } else if (s.posture === "sit") {
      want = clips.sit ?? clips.idle;
      fakeSit = !clips.sit;
    } else if (s.speed > 1.5 && clips.run) want = clips.run;
    else if (s.speed > 0.15) want = clips.walk ?? clips.run ?? clips.idle;
    else want = clips.idle;
    if (want && want !== current.current) {
      if (current.current) actions[current.current]?.fadeOut(0.3);
      actions[want]?.reset().fadeIn(0.3).play();
      current.current = want;
    }
    const act = want ? actions[want] : undefined;
    if (act && (want === clips.walk || want === clips.run)) act.timeScale = THREE.MathUtils.clamp(s.speed / (want === clips.run ? 2.2 : 1), 0.6, 1.8);
    else if (act) act.timeScale = 1;

    // stand-ins for clips the file doesn't have
    const P = pose.current;
    P.drop = THREE.MathUtils.damp(P.drop, fakeSleep ? 0.28 : fakeSit ? 0.12 : 0, 4, dt);
    P.tilt = THREE.MathUtils.damp(P.tilt, fakeSit ? -0.35 : 0, 4, dt);
    const t = clock.elapsedTime;
    if (inner.current) {
      inner.current.scale.setScalar(fit.k * (1 + Math.sin(t * (fakeSleep ? 1.2 : 1.9)) * 0.012));
      inner.current.position.set(fit.off.x, fit.off.y - P.drop, fit.off.z);
      inner.current.rotation.x = P.tilt;
    }

    if (head && s.look && s.posture === "stand") {
      const local = head.parent!.worldToLocal(s.look.clone());
      const yaw = THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -0.9, 0.9);
      head.rotation.y = THREE.MathUtils.damp(head.rotation.y, yaw, 6, dt);
    }

    // blink through a morph target, if the model has one
    const b = blink.current;
    if (t > b.next) {
      b.until = t + 0.14;
      b.next = t + 2.5 + Math.random() * 3.5;
    }
    const closed = t < b.until || s.posture === "sleep" ? 1 : 0;
    for (const { mesh, idx } of blinkMeshes) for (const i of idx) mesh.morphTargetInfluences![i] = closed;
  });

  return (
    <group ref={root}>
      <group ref={inner} position={fit.off.toArray()} scale={fit.k}>
        <primitive object={scene} />
      </group>
    </group>
  );
}
