import * as THREE from "three";

const mix = (a: string | THREE.Color, b: string | THREE.Color, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);

// Colors and light levels for a given daylight value (0 night .. 1 day).
export function makePalette(d: number) {
  // warm = golden hour / sunset window while the sun is partly up
  const warm = d > 0.02 ? 1 - THREE.MathUtils.smoothstep(d, 0.55, 1) : 0;
  const skyTop = mix(mix("#060a1c", "#2b6fb8", d), "#4a5fb0", warm * 0.6);
  const skyLow = mix(mix("#0d1432", "#bfe6f5", d), "#ffb36b", warm);
  return {
    warm,
    skyTop,
    skyLow,
    sunColor: mix("#ffffff", "#ffc27a", warm),
    sunDir: new THREE.Vector3(0.6, 0.18 + 0.5 * d * (1 - warm * 0.55), -0.8).normalize(),
    sky: skyLow,
    fog: mix(mix("#0a1230", "#b7e8ee", d), "#f2c9a0", warm * 0.7),
    ground: mix("#0b2a2a", "#2f8a4a", d),
    leaf: mix("#12684f", "#2fa15c", d),
    leafGlow: mix("#14b8a6", "#000000", d),
    trunk: mix("#2a1c3d", "#6b4a2b", d),
    water: mix("#0a5f9c", "#3bb4e0", d),
    ambient: 0.28 + 0.7 * d,
    ambientColor: mix("#7c7fe0", "#ffffff", d),
    sun: 1.9 * d * (1 - warm * 0.15),
    moon: 0.7 * (1 - d),
    night: 1 - d,
  };
}
export type Palette = ReturnType<typeof makePalette>;
