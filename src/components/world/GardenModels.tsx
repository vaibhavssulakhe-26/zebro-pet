"use client";

import { useGLTF } from "@react-three/drei";
import { Component, ReactNode, Suspense, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

// Quaternius "Stylized Nature MegaKit" (CC0): Draco meshes + WebP textures, served from /public.
const DIR = "/models/garden/";
useGLTF.setDecoderPath("/draco/");

export const FILES = {
  tree1: { file: "tree_common_1.glb", h: 7.26 },
  tree3: { file: "tree_common_3.glb", h: 9.43 },
  treeDead: { file: "tree_dead_1.glb", h: 9.5 },
  treeTwisted: { file: "tree_twisted_2.glb", h: 18.95 },
  bush: { file: "bush_common.glb", h: 1.58 },
  bushFlowers: { file: "bush_common_flowers.glb", h: 1.58 },
  fern: { file: "fern_1.glb", h: 0.84 },
  flower3: { file: "flower_3_single.glb", h: 2.07 },
  flower4: { file: "flower_4_single.glb", h: 2.42 },
  rock: { file: "rock_medium_3.glb", h: 2.32 },
  pebble: { file: "pebble_round_3.glb", h: 0.1 },
} as const;
export type ModelKey = keyof typeof FILES;

Object.values(FILES).forEach((f) => useGLTF.preload(DIR + f.file));

export interface Place {
  x: number;
  y: number;
  z: number;
  ry: number;
  s: number;
}

const tmp = new THREE.Object3D();
const m4 = new THREE.Matrix4();

// Many copies of one model in a handful of draw calls (one InstancedMesh per sub-mesh).
export function InstancedModel({ model, places, cast = false, leavesFrom }: { model: ModelKey; places: Place[]; cast?: boolean; leavesFrom?: ModelKey }) {
  const { scene } = useGLTF(DIR + FILES[model].file);
  // optional: borrow the green leaf texture of another model (the plain bush ships with a red autumn one)
  const donor = useGLTF(DIR + FILES[leavesFrom ?? model].file).scene;
  const parts = useMemo(() => {
    scene.updateMatrixWorld(true);
    const out: { geo: THREE.BufferGeometry; mat: THREE.Material; m: THREE.Matrix4 }[] = [];
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      let mat = mesh.material as THREE.MeshStandardMaterial;
      if (leavesFrom && /leaves/i.test(mat.name)) {
        let map: THREE.Texture | null = null;
        donor.traverse((o) => {
          const dm = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          if (!map && dm && /leaves/i.test(dm.name) && dm.map) map = dm.map;
        });
        if (map) {
          mat = mat.clone();
          mat.map = map;
          mat.needsUpdate = true;
        }
      }
      out.push({ geo: mesh.geometry, mat, m: mesh.matrixWorld.clone() });
    });
    return out;
  }, [scene, donor, leavesFrom]);
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);

  useLayoutEffect(() => {
    parts.forEach((part, pi) => {
      const im = refs.current[pi];
      if (!im) return;
      places.forEach((pl, i) => {
        tmp.position.set(pl.x, pl.y, pl.z);
        tmp.rotation.set(0, pl.ry, 0);
        tmp.scale.setScalar(pl.s);
        tmp.updateMatrix();
        m4.multiplyMatrices(tmp.matrix, part.m);
        im.setMatrixAt(i, m4);
      });
      im.count = places.length;
      im.instanceMatrix.needsUpdate = true;
    });
  }, [parts, places]);

  if (places.length === 0) return null;
  return (
    <>
      {parts.map((p, i) => (
        <instancedMesh
          key={i}
          ref={(el) => void (refs.current[i] = el)}
          args={[p.geo, p.mat, places.length]}
          castShadow={cast}
          receiveShadow
          frustumCulled={false}
        />
      ))}
    </>
  );
}

class Guard extends Component<{ fallback: ReactNode; children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  componentDidCatch(e: unknown) {
    console.warn("garden model failed to load, using the built-in version", e);
  }
  render() {
    return this.state.bad ? this.props.fallback : this.props.children;
  }
}

// Shows the built-in version while the files stream in, and keeps it if they fail.
export function WithModels({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  return (
    <Guard fallback={fallback}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </Guard>
  );
}

export const scaleTo = (model: ModelKey, targetHeight: number) => targetHeight / FILES[model].h;
