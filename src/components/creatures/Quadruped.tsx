"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CreatureState } from "@/lib/creature-state";
import { solveLeg } from "./ik";

export interface LegSpec {
  L1: number;
  L2: number;
  front: { x: number; y: number; z: number }; // hip anchor in body space (left side, x > 0)
  rear: { x: number; y: number; z: number };
  stride: number; // half stride length
  lift: number;
  duty: number;
  frontKneeForward: boolean;
  rearKneeForward: boolean;
}

export interface Spec {
  legs: LegSpec;
  neck: { y: number; z: number };
  maxSpeed: number;
  tail: { y: number; z: number };
  headLimits: { yaw: number; pitch: number };
  sitHeight: number; // body height factor when sitting
  scale?: number;
}

export interface RigRefs {
  head: React.RefObject<THREE.Group | null>;
  jaw: React.RefObject<THREE.Group | null>;
  eyeL: React.RefObject<THREE.Group | null>;
  eyeR: React.RefObject<THREE.Group | null>;
  lidL: React.RefObject<THREE.Group | null>;
  lidR: React.RefObject<THREE.Group | null>;
  earL: React.RefObject<THREE.Group | null>;
  earR: React.RefObject<THREE.Group | null>;
  tail: React.RefObject<THREE.Group | null>;
  eyeMat: THREE.MeshStandardMaterial;
  glowMat: THREE.MeshStandardMaterial;
  light: React.RefObject<THREE.PointLight | null>;
}

export interface Slots {
  torso: (r: RigRefs) => React.ReactNode;
  head: (r: RigRefs) => React.ReactNode;
  upper: (side: "front" | "rear", r: RigRefs) => React.ReactNode; // local origin at the hip, pointing down
  lower: (side: "front" | "rear", r: RigRefs) => React.ReactNode; // local origin at the knee
  paw: (side: "front" | "rear", r: RigRefs) => React.ReactNode; // local origin at the ankle
  tail: (r: RigRefs) => React.ReactNode;
}

interface Props {
  spec: Spec;
  slots: Slots;
  state: React.RefObject<CreatureState>;
  eyeColor: string;
  glowColor: string;
  night: number; // 0..1
  calm?: boolean;
  onClick?: () => void;
  getGroundY?: (x: number, z: number) => number;
}

const LEGS = [
  { key: "FL", side: "front" as const, sx: 1, phase: 0 },
  { key: "FR", side: "front" as const, sx: -1, phase: 0.5 },
  { key: "RL", side: "rear" as const, sx: 1, phase: 0.5 },
  { key: "RR", side: "rear" as const, sx: -1, phase: 0 },
];

const damp = THREE.MathUtils.damp;
const tmpV = new THREE.Vector3();

export default function Quadruped({ spec, slots, state, eyeColor, glowColor, night, calm = false, onClick, getGroundY }: Props) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const neck = useRef<THREE.Group>(null);
  const legGroups = useRef<Record<string, { hip: THREE.Group | null; knee: THREE.Group | null; ankle: THREE.Group | null }>>({
    FL: { hip: null, knee: null, ankle: null },
    FR: { hip: null, knee: null, ankle: null },
    RL: { hip: null, knee: null, ankle: null },
    RR: { hip: null, knee: null, ankle: null },
  });

  const eyeMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: eyeColor, emissive: eyeColor, emissiveIntensity: 1.6, toneMapped: false }),
    [eyeColor],
  );
  const glowMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: glowColor, emissive: glowColor, emissiveIntensity: 1.4, toneMapped: false }),
    [glowColor],
  );
  useEffect(() => () => (eyeMat.dispose(), glowMat.dispose()), [eyeMat, glowMat]);

  const refs: RigRefs = {
    head: useRef(null),
    jaw: useRef(null),
    eyeL: useRef(null),
    eyeR: useRef(null),
    lidL: useRef(null),
    lidR: useRef(null),
    earL: useRef(null),
    earR: useRef(null),
    tail: useRef(null),
    eyeMat,
    glowMat,
    light: useRef(null),
  };

  const anim = useRef({
    phase: 0,
    gait: 0,
    sit: 0,
    sleep: 0,
    bodyY: 0,
    pitch: 0,
    yaw: 0,
    headPitch: 0,
    tilt: 0,
    shotId: -1,
    shotT: 1,
    shotType: "jump" as string,
    blinkAt: 2,
    blinkUntil: 0,
    open: 1,
    glow: 1,
  });

  const { legs } = spec;
  // body height so the hips sit one (nearly straight) leg above the ground
  const stand = (legs.L1 + legs.L2) * 0.94 - (legs.front.y + legs.rear.y) / 2;

  useFrame((frame, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const t = frame.clock.elapsedTime;
    const s = state.current!;
    const a = anim.current;
    const g = root.current;
    const b = body.current;
    if (!g || !b) return;

    // ---- one-shot reactions
    if (s.shot && s.shot.id !== a.shotId) {
      a.shotId = s.shot.id;
      a.shotT = 0;
      a.shotType = s.shot.type;
    }
    const shotLen = a.shotType === "jump" ? 0.9 : a.shotType === "eat" || a.shotType === "charge" ? 2.2 : a.shotType === "sniff" ? 2.2 : a.shotType === "stretch" ? 2.6 : a.shotType === "yawn" ? 2.4 : 1.8;
    if (a.shotT < 1) a.shotT = Math.min(1, a.shotT + dt / shotLen);
    const shotOn = a.shotT < 1;
    const sp = a.shotT;

    // ---- posture blending
    a.sit = damp(a.sit, s.posture === "sit" || s.posture === "sleep" ? 1 : 0, 4, dt);
    a.sleep = damp(a.sleep, s.posture === "sleep" ? 1 : 0, 3, dt);

    // ---- gait
    const moving = s.speed > 0.05 && s.posture === "stand";
    a.gait = damp(a.gait, moving ? Math.min(1, s.speed / spec.maxSpeed) : 0, 6, dt);
    const freq = Math.min(3.4, Math.max(0.6, (s.speed * legs.duty) / (2 * legs.stride)));
    if (moving) a.phase = (a.phase + dt * freq) % 1;

    // ---- body pose
    let jumpY = 0;
    let tuck = 0;
    if (shotOn && a.shotType === "jump") {
      jumpY = Math.sin(sp * Math.PI) * 0.75;
      tuck = Math.sin(sp * Math.PI);
    }
    if (shotOn && a.shotType === "happy" && !calm) jumpY = Math.abs(Math.sin(sp * Math.PI * 3)) * 0.28;
    if (shotOn && a.shotType === "play" && !calm) jumpY = Math.abs(Math.sin(sp * Math.PI * 4)) * 0.22;

    const sitFactor = a.sit * (1 - a.sleep);
    const bodyTarget = stand * (1 - a.sit) + stand * spec.sitHeight * sitFactor + stand * 0.34 * a.sleep + (a.sleep > 0.5 ? 0 : 0);
    const bob = -Math.cos(a.phase * Math.PI * 4) * 0.025 * a.gait;
    const breath = Math.sin(t * (s.mood === "tired" ? 1.2 : 1.9)) * 0.012;
    a.bodyY = damp(a.bodyY, bodyTarget + 0.07, 8, dt);
    const eatDip = shotOn && a.shotType === "eat" ? Math.sin(sp * Math.PI * 7) * 0.02 : 0;
    const stretchLean = shotOn && a.shotType === "stretch" ? Math.sin(sp * Math.PI) * 0.3 : 0;
    const pitchTarget = stretchLean - 0.62 * sitFactor + (shotOn && a.shotType === "eat" ? 0.18 * Math.sin(sp * Math.PI) : 0) - (tuck * 0.2) + Math.sin(a.phase * Math.PI * 2) * 0.02 * a.gait;
    a.pitch = damp(a.pitch, pitchTarget, 7, dt);

    // ---- placement in the world
    g.position.copy(s.pos);
    if (getGroundY) g.position.y = getGroundY(s.pos.x, s.pos.z);
    g.rotation.y = s.heading;
    b.position.y = a.bodyY + bob + breath + jumpY + eatDip;
    b.rotation.x = a.pitch;
    b.rotation.z = Math.sin(a.phase * Math.PI * 2) * 0.025 * a.gait;

    // ---- legs: world-space foot targets solved with two-bone IK
    const cp = Math.cos(a.pitch);
    const sn = Math.sin(a.pitch);
    for (const leg of LEGS) {
      const lg = legGroups.current[leg.key];
      if (!lg.hip || !lg.knee || !lg.ankle) continue;
      const anchor = leg.side === "front" ? legs.front : legs.rear;
      // hip height above ground in world
      const hipWorldY = b.position.y + (anchor.y * cp - anchor.z * sn);
      const p = (a.phase + leg.phase) % 1;
      let fW: number;
      let lift: number;
      if (p < legs.duty) {
        fW = legs.stride - (2 * legs.stride * p) / legs.duty;
        lift = 0;
      } else {
        const q = (p - legs.duty) / (1 - legs.duty);
        fW = -legs.stride + 2 * legs.stride * q;
        lift = Math.sin(q * Math.PI) * legs.lift;
      }
      fW *= a.gait;
      lift *= a.gait;
      let dW = hipWorldY - lift;
      // sit: hind legs fold forward; front legs stay planted. sleep: everything tucks.
      if (leg.side === "rear") fW = fW * (1 - a.sit) + legs.L1 * 0.55 * a.sit;
      if (leg.side === "front") fW = fW * (1 - a.sleep) + legs.L1 * 0.5 * a.sleep;
      dW -= tuck * 0.3;
      if (leg.key === "FL" && shotOn && a.shotType === "wave") {
        // raise a front paw and wave it
        dW -= 0.3 * Math.sin(Math.min(1, sp * 6) * Math.PI / 2) * (sp < 0.9 ? 1 : (1 - sp) * 10);
        fW += 0.22 + Math.sin(sp * Math.PI * 12) * 0.16;
      }
      dW = Math.max(dW, 0.05);
      // world -> body frame (undo the body's pitch)
      const yW = -dW;
      const yB = yW * cp + fW * sn;
      const zB = -yW * sn + fW * cp;
      const sol = solveLeg(legs.L1, legs.L2, zB, -yB, leg.side === "front" ? legs.frontKneeForward : legs.rearKneeForward);
      lg.hip.rotation.x = -sol.upper;
      lg.knee.rotation.x = -sol.knee;
      lg.ankle.rotation.x = sol.upper + sol.knee - a.pitch; // keep the paw flat on the ground
    }

    // ---- head, neck, eyes
    const head = refs.head.current;
    const nk = neck.current;
    let yawT = 0;
    let pitchT = 0.0;
    let tilt = 0;
    if (s.look && nk) {
      b.updateWorldMatrix(true, false);
      tmpV.copy(s.look);
      b.worldToLocal(tmpV);
      tmpV.sub(nk.position);
      const yaw = Math.atan2(tmpV.x, tmpV.z);
      const pit = -Math.atan2(tmpV.y, Math.hypot(tmpV.x, tmpV.z));
      const ly = spec.headLimits.yaw;
      yawT = THREE.MathUtils.clamp(yaw, -ly, ly);
      pitchT = THREE.MathUtils.clamp(pit - a.pitch * 0.5, -spec.headLimits.pitch, spec.headLimits.pitch);
      s.bodyTurnWanted = yaw - yawT;
    } else {
      s.bodyTurnWanted = 0;
      yawT = Math.sin(t * 0.5) * 0.12;
    }
    const sad = s.mood === "hungry" || s.mood === "lonely";
    const tired = s.mood === "tired";
    if (sad) pitchT += 0.28;
    if (tired) pitchT += 0.2;
    if (a.sleep > 0.1) pitchT = pitchT * (1 - a.sleep) + 0.6 * a.sleep;
    if (s.voice === "listening") tilt = 0.22;
    if (s.voice === "thinking") {
      yawT += Math.sin(t * 1.4) * 0.4;
      pitchT += -0.1;
    }
    if (s.voice === "speaking") {
      pitchT += Math.sin(t * 5) * 0.04;
      yawT += Math.sin(t * 2.2) * 0.06;
    }
    if (shotOn && a.shotType === "eat") pitchT += 0.45 * Math.sin(sp * Math.PI * 7) * 0.5 + 0.2;
    if (shotOn && a.shotType === "sniff") pitchT += 0.5 * Math.sin(sp * Math.PI) + Math.sin(sp * Math.PI * 9) * 0.08;
    if (shotOn && a.shotType === "stretch") pitchT -= 0.3 * Math.sin(sp * Math.PI);
    const yawnAmt = shotOn && a.shotType === "yawn" ? Math.sin(sp * Math.PI) : 0;
    if (yawnAmt) pitchT -= 0.35 * yawnAmt;
    a.headPitch = damp(a.headPitch, pitchT, 6, dt);
    a.yaw = damp(a.yaw, yawT, 6, dt);
    a.tilt = damp(a.tilt, tilt, 5, dt);
    if (nk) {
      nk.rotation.y = a.yaw * 0.45;
      nk.rotation.x = a.headPitch * 0.4;
    }
    if (head) {
      head.rotation.y = a.yaw * 0.55;
      head.rotation.x = a.headPitch * 0.6;
      head.rotation.z = a.tilt;
    }

    // jaw
    if (refs.jaw.current) {
      const eatOpen = shotOn && a.shotType === "eat" ? Math.abs(Math.sin(sp * Math.PI * 7)) * 0.5 : 0;
      refs.jaw.current.rotation.x = damp(refs.jaw.current.rotation.x, s.mouth * 0.45 + eatOpen + yawnAmt * 0.7, 18, dt);
    }

    // blinking and lids: 1 = open
    if (t > a.blinkAt) {
      a.blinkUntil = t + 0.14;
      a.blinkAt = t + 2.5 + Math.random() * 3.5;
    }
    let openT = 1;
    if (t < a.blinkUntil) openT = 0.06;
    if (tired) openT = Math.min(openT, 0.45);
    if (a.sleep > 0.5) openT = 0.04;
    if (yawnAmt > 0.3) openT = 0.06;
    if (s.voice === "listening") openT = Math.min(1.1, openT * 1.1);
    a.open = damp(a.open, openT, 22, dt);
    for (const lid of [refs.lidL.current, refs.lidR.current]) if (lid) lid.scale.y = Math.max(0.04, a.open);
    // eyes drift toward the cursor a little within their sockets
    const ex = THREE.MathUtils.clamp((s.bodyTurnWanted + (yawT - a.yaw)) * 0.05, -0.04, 0.04);
    for (const eye of [refs.eyeL.current, refs.eyeR.current]) if (eye) eye.position.x = damp(eye.position.x, ex, 10, dt);

    // glow
    const happyBoost = s.mood === "happy" || s.mood === "ecstatic" ? 1.25 : 1;
    const dim = sad || tired ? 0.7 : 1;
    const listen = s.voice === "listening" ? 1.3 : 1;
    const noticed = s.noticed ? 1.15 : 1;
    a.glow = damp(a.glow, s.glow * happyBoost * dim * listen * noticed * (a.sleep > 0.5 ? 0.4 : 1), 3, dt);
    eyeMat.emissiveIntensity = 0.4 + 1.5 * a.glow;
    glowMat.emissiveIntensity = 0.5 + 1.3 * a.glow + (shotOn && a.shotType === "charge" ? 1.5 * Math.sin(sp * Math.PI) : 0);
    if (refs.light.current) refs.light.current.intensity = a.glow * (0.25 + 2.2 * night);

    // ears and tail
    const earTwitch = s.noticed ? 0.18 : Math.sin(t * 0.7) * 0.03;
    if (refs.earL.current) refs.earL.current.rotation.z = damp(refs.earL.current.rotation.z, 0.2 + earTwitch + (sad ? 0.35 : 0), 6, dt);
    if (refs.earR.current) refs.earR.current.rotation.z = damp(refs.earR.current.rotation.z, -0.2 - earTwitch - (sad ? 0.35 : 0), 6, dt);
    if (refs.tail.current) {
      const wag = (s.mood === "happy" || s.mood === "ecstatic" || (shotOn && a.shotType === "happy") ? 0.5 : 0.18) * (calm ? 0.4 : 1);
      refs.tail.current.rotation.y = Math.sin(t * (wag > 0.3 ? 6 : 1.8) + a.phase * 6) * wag;
      refs.tail.current.rotation.x = sad ? -0.45 : 0.1 + Math.sin(t * 1.2) * 0.05;
    }
  });

  return (
    <group ref={root} onClick={(e) => (e.stopPropagation(), onClick?.())} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
      <group ref={body} scale={spec.scale ?? 1}>
        {slots.torso(refs)}
        <group ref={neck} position={[0, spec.neck.y, spec.neck.z]}>
          <group ref={refs.head}>
            {slots.head(refs)}
            <pointLight ref={refs.light} position={[0, 0.1, 1.5]} color={eyeColor} distance={6} intensity={1} />
          </group>
        </group>
        {LEGS.map((leg) => {
          const anchor = leg.side === "front" ? legs.front : legs.rear;
          return (
            <group
              key={leg.key}
              position={[anchor.x * leg.sx, anchor.y, anchor.z]}
              ref={(el) => void (legGroups.current[leg.key].hip = el)}
            >
              {slots.upper(leg.side, refs)}
              <group position={[0, -legs.L1, 0]} ref={(el) => void (legGroups.current[leg.key].knee = el)}>
                {slots.lower(leg.side, refs)}
                <group position={[0, -legs.L2, 0]} ref={(el) => void (legGroups.current[leg.key].ankle = el)}>
                  {slots.paw(leg.side, refs)}
                </group>
              </group>
            </group>
          );
        })}
        <group position={[0, spec.tail.y, spec.tail.z]} ref={refs.tail}>
          {slots.tail(refs)}
        </group>
      </group>
    </group>
  );
}
