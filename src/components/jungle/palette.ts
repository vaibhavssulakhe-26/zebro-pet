import * as THREE from "three";

const mix = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);

// Colors and light levels for a given daylight value (0 night .. 1 day).
export function makePalette(d: number) {
  return {
    sky: mix("#060a1c", "#8fd9ea", d),
    fog: mix("#0a1230", "#b7e8ee", d),
    ground: mix("#0b2a2a", "#2f8a4a", d),
    leaf: mix("#12684f", "#2fa15c", d),
    leafGlow: mix("#14b8a6", "#000000", d),
    trunk: mix("#2a1c3d", "#6b4a2b", d),
    water: mix("#0a5f9c", "#3bb4e0", d),
    ambient: 0.28 + 0.7 * d,
    ambientColor: mix("#7c7fe0", "#ffffff", d),
    sun: 1.7 * d,
    moon: 0.7 * (1 - d),
    night: 1 - d,
  };
}
export type Palette = ReturnType<typeof makePalette>;
