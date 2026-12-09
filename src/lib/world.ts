import * as THREE from "three";
import { seeded } from "@/components/jungle/rand";

// Shared description of the walkable forest: terrain height, the winding stone
// path, and the trees/rocks the pet has to walk around.

export const PATH_WIDTH = 2.6;

export function groundY(x: number, z: number): number {
  const hills = 0.55 * Math.sin(x * 0.11 + 1) * Math.cos(z * 0.09) + 0.35 * Math.sin(z * 0.07 + x * 0.04);
  const rise = Math.max(0, -z) * 0.035; // the path climbs gently into the forest
  const flatten = THREE.MathUtils.smoothstep(Math.hypot(x, z - 4), 2, 9); // calm clearing near the start
  return hills * (0.25 + 0.75 * flatten) + rise * flatten;
}

const PATH_XZ: [number, number][] = [
  [0, 8],
  [-1.8, 3.5],
  [1.6, -1.5],
  [4.4, -6.5],
  [2.4, -12.5],
  [-3.2, -17.5],
  [-5.6, -24],
  [-1.2, -31],
  [4, -38],
  [6, -46],
];

export const pathCurve = new THREE.CatmullRomCurve3(
  PATH_XZ.map(([x, z]) => new THREE.Vector3(x, 0, z)),
  false,
  "catmullrom",
  0.5,
);

const SAMPLES = 480;
export const pathSamples: THREE.Vector3[] = Array.from({ length: SAMPLES + 1 }, (_, i) => {
  const p = pathCurve.getPointAt(i / SAMPLES);
  p.y = groundY(p.x, p.z);
  return p;
});

export function pathPointAt(u: number, out = new THREE.Vector3()) {
  const i = Math.min(SAMPLES, Math.max(0, Math.round(u * SAMPLES)));
  return out.copy(pathSamples[i]);
}

export function nearestPathU(x: number, z: number): { u: number; dist: number } {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i <= SAMPLES; i++) {
    const p = pathSamples[i];
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return { u: best / SAMPLES, dist: Math.sqrt(bd) };
}

// Height a paw rests on: the terrain, plus the stone thickness while on the path.
export function walkY(x: number, z: number): number {
  const { dist } = nearestPathU(x, z);
  return groundY(x, z) + (dist < PATH_WIDTH * 0.5 ? 0.05 : 0);
}

export interface Obstacle {
  x: number;
  z: number;
  r: number;
  kind: "tree" | "rock";
  h: number;
  s: number;
}

function distToPath(x: number, z: number) {
  let bd = Infinity;
  for (let i = 0; i <= SAMPLES; i += 4) {
    const p = pathSamples[i];
    bd = Math.min(bd, (p.x - x) ** 2 + (p.z - z) ** 2);
  }
  return Math.sqrt(bd);
}

export const obstacles: Obstacle[] = (() => {
  const r = seeded(2024);
  const out: Obstacle[] = [];
  let guard = 0;
  while (out.length < 130 && guard++ < 4000) {
    const x = (r() - 0.5) * 100;
    const z = 14 - r() * 78;
    if (distToPath(x, z) < 3.6) continue; // keep the path and its margin clear
    if (Math.hypot(x, z - 3) < 6) continue; // and the starting clearing
    const rock = r() < 0.22;
    out.push({ x, z, r: rock ? 0.5 + r() * 0.5 : 0.55, kind: rock ? "rock" : "tree", h: 5 + r() * 5, s: 0.8 + r() * 0.8 });
  }
  return out;
})();

// Push a position out of any obstacle circle (used for steering and camera).
export function repel(x: number, z: number, margin: number, out: { x: number; z: number }) {
  let ox = 0;
  let oz = 0;
  for (const o of obstacles) {
    const dx = x - o.x;
    const dz = z - o.z;
    const d = Math.hypot(dx, dz);
    const lim = o.r + margin;
    if (d < lim && d > 1e-4) {
      const push = (lim - d) / lim;
      ox += (dx / d) * push;
      oz += (dz / d) * push;
    }
  }
  out.x = ox;
  out.z = oz;
  return out;
}
