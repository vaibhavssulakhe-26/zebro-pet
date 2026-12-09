// Planar two-bone IK. Coordinates are (f, d): f = forward, d = down, measured from the hip.
// Returns the absolute angle of the upper bone and the knee's relative bend, both measured
// from "straight down" with positive = swinging forward.
export function solveLeg(L1: number, L2: number, f: number, d: number, kneeForward: boolean) {
  const reach = Math.hypot(f, d);
  const D = Math.min(L1 + L2 - 1e-3, Math.max(Math.abs(L1 - L2) + 1e-3, reach));
  const toTarget = Math.atan2(f, d);
  const alpha = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D))));
  const a1 = toTarget + (kneeForward ? alpha : -alpha);
  // knee position, then the lower bone's absolute angle
  const kf = L1 * Math.sin(a1);
  const kd = L1 * Math.cos(a1);
  const tf = Math.sin(toTarget) * D;
  const td = Math.cos(toTarget) * D;
  const a2 = Math.atan2(tf - kf, td - kd);
  return { upper: a1, knee: a2 - a1 };
}
