"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { groundY, repel } from "@/lib/world";

export interface CameraControls {
  yaw: number;
  pitch: number;
  dist: number;
  freeTarget: THREE.Vector3;
}

export type CameraMode = "follow" | "free";

const tmp = { x: 0, z: 0 };

// Third-person camera: drag to orbit, wheel / pinch to zoom, arrows to orbit, +/- to zoom.
// "free" mode detaches from the pet and WASD moves the view. It stays above the terrain
// and is pushed out of trees and rocks.
export default function CameraRig({
  target,
  mode,
  interactive,
  controls,
  auto = false,
}: {
  target: React.RefObject<THREE.Vector3>;
  mode: CameraMode;
  interactive: boolean;
  controls: React.RefObject<CameraControls>;
  auto?: boolean;
}) {
  const { camera, gl } = useThree();
  const look = useRef(new THREE.Vector3());
  const keys = useRef<Record<string, boolean>>({});
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef(0);

  useEffect(() => {
    if (!interactive) return;
    const el = gl.domElement;
    const c = controls.current!;
    const down = (e: PointerEvent) => {
      el.setPointerCapture?.(e.pointerId);
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size === 2) {
        const [a, b] = [...pointers.current.values()];
        pinch.current = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const move = (e: PointerEvent) => {
      const prev = pointers.current.get(e.pointerId);
      if (!prev) return;
      const cur = { x: e.clientX, y: e.clientY };
      pointers.current.set(e.pointerId, cur);
      if (pointers.current.size === 1) {
        c.yaw -= (cur.x - prev.x) * 0.006;
        c.pitch = THREE.MathUtils.clamp(c.pitch + (cur.y - prev.y) * 0.004, 0.08, 1.3);
      } else if (pointers.current.size === 2) {
        const [a, b] = [...pointers.current.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch.current) c.dist = THREE.MathUtils.clamp(c.dist * (pinch.current / d), 2.2, 16);
        pinch.current = d;
      }
    };
    const up = (e: PointerEvent) => {
      pointers.current.delete(e.pointerId);
      pinch.current = 0;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      c.dist = THREE.MathUtils.clamp(c.dist * Math.exp(e.deltaY * 0.001), 2.2, 16);
    };
    const kd = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT" || (e.target as HTMLElement)?.tagName === "TEXTAREA") return;
      keys.current[e.key.toLowerCase()] = true;
    };
    const ku = (e: KeyboardEvent) => (keys.current[e.key.toLowerCase()] = false);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
    };
  }, [gl, controls, interactive]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const c = controls.current!;
    const k = keys.current;
    if (interactive) {
      if (k["arrowleft"] || k["q"]) c.yaw += dt * 1.6;
      if (k["arrowright"] || k["e"]) c.yaw -= dt * 1.6;
      if (k["arrowup"]) c.pitch = Math.min(1.3, c.pitch + dt);
      if (k["arrowdown"]) c.pitch = Math.max(0.08, c.pitch - dt);
      if (k["="] || k["+"]) c.dist = Math.max(2.2, c.dist - dt * 6);
      if (k["-"]) c.dist = Math.min(16, c.dist + dt * 6);
    }
    if (auto) c.yaw += dt * 0.12;

    // what the camera looks at
    const goal = new THREE.Vector3();
    if (mode === "free") {
      if (interactive) {
        const sp = 7 * dt;
        const fx = -Math.sin(c.yaw);
        const fz = -Math.cos(c.yaw);
        if (k["w"]) (c.freeTarget.x += fx * sp, (c.freeTarget.z += fz * sp));
        if (k["s"]) (c.freeTarget.x -= fx * sp, (c.freeTarget.z -= fz * sp));
        if (k["a"]) (c.freeTarget.x += fz * sp, (c.freeTarget.z -= fx * sp));
        if (k["d"]) (c.freeTarget.x -= fz * sp, (c.freeTarget.z += fx * sp));
      }
      c.freeTarget.y = groundY(c.freeTarget.x, c.freeTarget.z) + 1;
      goal.copy(c.freeTarget);
    } else {
      goal.copy(target.current!).add(new THREE.Vector3(0, 0.9, 0));
      c.freeTarget.copy(goal);
    }
    look.current.lerp(goal, 1 - Math.exp(-5 * dt));

    // orbit position
    const cp = Math.cos(c.pitch);
    const wantX = look.current.x + Math.sin(c.yaw) * Math.cos(0) * c.dist * cp;
    const wantZ = look.current.z + Math.cos(c.yaw) * c.dist * cp;
    let wantY = look.current.y + Math.sin(c.pitch) * c.dist;
    repel(wantX, wantZ, 0.9, tmp);
    const px = wantX + tmp.x * 1.4;
    const pz = wantZ + tmp.z * 1.4;
    wantY = Math.max(wantY, groundY(px, pz) + 0.6);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, px, 6, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, wantY, 6, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, pz, 6, dt);
    camera.lookAt(look.current);
  });
  return null;
}
