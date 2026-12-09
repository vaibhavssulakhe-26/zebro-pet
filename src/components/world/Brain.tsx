"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { CreatureState, OneShot, VoicePhase } from "@/lib/creature-state";
import type { PetCommand } from "@/lib/pet-commands";
import type { Mood } from "@/lib/types";
import { sfx } from "@/lib/sound";
import { GARDEN, groundY, nearestPathU, pathPointAt, repel } from "@/lib/world";

export interface WorldCommand {
  name: PetCommand | "levelup" | "pet" | "feed" | "charge" | "playball" | "swing";
  id: number;
}

export type Inbox = { type: "goto"; point: THREE.Vector3 }[];

export const BOWL = new THREE.Vector3(-3.4, 0, 6.2);
export const STATION = new THREE.Vector3(3.4, 0, 6.2);
export const BALL = new THREE.Vector3(0.6, 0, 7.4);

const SPEEDS = { panda: { walk: 1.0, run: 1.7 } };
const HEAD_H = { panda: 0.95 };
const TURN = 3.4;

export interface BrainProps {
  state: React.RefObject<CreatureState>;
  species: "panda";
  mood: Mood;
  glow: number;
  command: WorldCommand | null;
  voice: VoicePhase;
  mouth: React.RefObject<number>;
  inbox: React.RefObject<Inbox>;
  marker: React.RefObject<THREE.Group | null>;
  hero: boolean;
  calm: boolean;
  onStatus?: (s: string) => void;
}

interface Errand {
  at: THREE.Vector3;
  shot: OneShot;
  fired: boolean;
  t: number;
}

const ang = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const tmpR = { x: 0, z: 0 };

// Decides where the pet walks and what it does: path following, click-to-walk, come/follow/stop,
// sit/sleep/jump, care errands (bowl, charger, ball). Writes into the shared CreatureState.
export default function Brain(props: BrainProps) {
  const { state, species, hero, calm } = props;
  const { camera, pointer } = useThree();

  const live = useRef(props);
  live.current = props;

  const b = useRef({
    mode: (hero ? "path" : "idle") as "idle" | "goto" | "path" | "follow" | "come",
    goal: new THREE.Vector3(),
    pathDir: 1,
    pathU: 0,
    pathCheck: 0,
    errand: null as Errand | null,
    lastCmd: -1,
    shotId: 1,
    lookCamUntil: 0,
    idleSince: 0,
    lastPointer: new THREE.Vector2(9, 9),
    pointerStill: 0,
    cursorGround: new THREE.Vector3(),
    arrivedLook: false,
    status: "",
    intro: true,
    nextIdle: 7,
    stepAcc: 0,
    sitUntil: 0,
  });

  // spawn in the forest and walk down the path toward the viewer
  useEffect(() => {
    const s = state.current!;
    const bb = b.current;
    if (hero) {
      pathPointAt(0.35, s.pos);
      s.heading = Math.PI;
      bb.mode = "path";
      bb.pathDir = 1;
      return;
    }
    pathPointAt(0.32, s.pos);
    s.heading = 0;
    bb.mode = "goto";
    bb.goal.copy(pathPointAt(0.04));
    bb.intro = true;
  }, [state, hero]);

  const shot = (type: OneShot) => {
    state.current!.shot = { type, id: ++b.current.shotId };
  };
  const setStatus = (t: string) => {
    if (b.current.status !== t) {
      b.current.status = t;
      live.current.onStatus?.(t);
    }
  };

  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const t = clock.elapsedTime;
    const p = live.current;
    const s = state.current!;
    const bb = b.current;
    const sp = SPEEDS[species];

    s.mood = p.mood;
    s.glow = p.glow;
    s.voice = p.voice;
    s.mouth = p.mouth.current ?? 0;

    // ---- commands from voice, buttons and care actions
    const cmd = p.command;
    if (cmd && cmd.id !== bb.lastCmd) {
      bb.lastCmd = cmd.id;
      const wake = () => {
        if (s.posture !== "stand") s.posture = "stand";
        bb.idleSince = t;
      };
      switch (cmd.name) {
        case "come":
          wake();
          bb.mode = "come";
          bb.errand = null;
          bb.arrivedLook = false;
          break;
        case "walk":
          wake();
          bb.mode = "path";
          bb.errand = null;
          bb.pathDir = 1;
          break;
        case "follow":
          wake();
          bb.mode = "follow";
          bb.errand = null;
          break;
        case "stop":
          bb.mode = "idle";
          bb.errand = null;
          bb.lookCamUntil = t + 4;
          break;
        case "sit":
          bb.mode = "idle";
          bb.errand = null;
          s.posture = "sit";
          break;
        case "stand":
          wake();
          break;
        case "sleep":
          bb.mode = "idle";
          bb.errand = null;
          s.posture = "sleep";
          break;
        case "jump":
          wake();
          shot("jump");
          break;
        case "wave":
          wake();
          bb.mode = "idle";
          bb.errand = null;
          shot("wave");
          bb.lookCamUntil = t + 3;
          break;
        case "pet":
          wake();
          shot("happy");
          bb.lookCamUntil = t + 2;
          break;
        case "levelup":
          wake();
          shot("jump");
          break;
        case "play":
        case "playball":
          wake();
          bb.mode = "idle";
          bb.errand = { at: BALL.clone(), shot: "play", fired: false, t: 0 };
          break;
        case "feed":
          wake();
          bb.mode = "idle";
          bb.errand = { at: BOWL.clone(), shot: "eat", fired: false, t: 0 };
          break;
        case "swing":
          wake();
          bb.mode = "idle";
          bb.errand = { at: new THREE.Vector3(GARDEN.swing.x, 0, GARDEN.swing.z + 1.6), shot: "happy", fired: false, t: 0 };
          break;
        case "charge":
          wake();
          bb.mode = "idle";
          bb.errand = { at: STATION.clone(), shot: "charge", fired: false, t: 0 };
          break;
      }
    }
    // click-to-walk
    const inbox = p.inbox.current!;
    while (inbox.length) {
      const m = inbox.shift()!;
      if (m.type === "goto") {
        if (s.posture !== "stand") s.posture = "stand";
        bb.mode = "goto";
        bb.errand = null;
        bb.goal.copy(m.point);
      }
    }

    // ---- cursor on the ground (flat approximation at the pet's height)
    const ray = new THREE.Vector3(pointer.x, pointer.y, 0.5).unproject(camera).sub(camera.position).normalize();
    if (Math.abs(ray.y) > 0.02) {
      const k = (s.pos.y - camera.position.y) / ray.y;
      if (k > 0) bb.cursorGround.copy(camera.position).addScaledVector(ray, k);
    }
    const moved = bb.lastPointer.distanceTo(pointer) > 0.004;
    if (moved) {
      bb.lastPointer.copy(pointer);
      bb.pointerStill = 0;
    } else bb.pointerStill += dt;

    // ---- where to go
    let target: THREE.Vector3 | null = null;
    let arrive = 0.3;
    let easeOut = true;
    const err = bb.errand;
    if (err) {
      target = err.at;
      arrive = 0.9;
    } else if (bb.mode === "goto") {
      target = bb.goal;
    } else if (bb.mode === "path") {
      bb.pathCheck -= dt;
      if (bb.pathCheck <= 0) {
        bb.pathU = nearestPathU(s.pos.x, s.pos.z).u;
        bb.pathCheck = 0.15;
      }
      const u2 = THREE.MathUtils.clamp(bb.pathU + bb.pathDir * 0.03, 0, 1);
      target = pathPointAt(u2);
      arrive = 0;
      easeOut = false;
      if ((bb.pathDir > 0 && bb.pathU > 0.985) || (bb.pathDir < 0 && bb.pathU < 0.03)) bb.pathDir *= -1;
    } else if (bb.mode === "follow") {
      target = bb.cursorGround;
      arrive = 1.8;
    } else if (bb.mode === "come") {
      const away = new THREE.Vector3(s.pos.x - camera.position.x, 0, s.pos.z - camera.position.z);
      if (away.lengthSq() > 1e-4) away.normalize();
      bb.goal.set(camera.position.x + away.x * 2.6, 0, camera.position.z + away.z * 2.6);
      target = bb.goal;
      arrive = 0.6;
    }

    const busy = s.shot && !err ? false : false;
    void busy;
    const canMove = s.posture === "stand";
    let targetSpeed = 0;
    if (target && canMove) {
      const dx = target.x - s.pos.x;
      const dz = target.z - s.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > arrive) {
        repel(s.pos.x, s.pos.z, 0.95, tmpR);
        let vx = dx / dist + tmpR.x * 2.6;
        let vz = dz / dist + tmpR.z * 2.6;
        const vl = Math.hypot(vx, vz) || 1;
        vx /= vl;
        vz /= vl;
        const want = Math.atan2(vx, vz);
        const diff = ang(s.heading, want);
        s.heading += THREE.MathUtils.clamp(diff, -TURN * dt, TURN * dt);
        const slow = THREE.MathUtils.clamp(1 - Math.abs(diff) / 1.7, 0.12, 1);
        const base = (dist > 7 && !hero ? sp.run : sp.walk) * (p.mood === "tired" ? 0.7 : 1);
        const ease = easeOut ? Math.min(1, (dist - arrive) / 1.4 + 0.2) : 1;
        targetSpeed = base * slow * ease;
        bb.arrivedLook = false;
      } else {
        // arrived
        if (err && !err.fired) {
          err.fired = true;
          shot(err.shot);
          bb.lookCamUntil = 0;
        }
        if (bb.mode === "goto" && !err) {
          bb.mode = "idle";
          bb.idleSince = t;
        }
        if (bb.mode === "come" && !err) bb.arrivedLook = true;
      }
    }
    if (err?.fired) {
      err.t += dt;
      if (err.t > (err.shot === "play" ? 2.6 : 2.4)) bb.errand = null;
      if (err.shot === "play" && err.t < 2.6) {
        // chase the ball in a small circle
        err.at.set(BALL.x + Math.sin(err.t * 2.4) * 1.6, 0, BALL.z + Math.cos(err.t * 2.4) * 1.0);
        err.fired = true;
      }
    }
    s.speed = THREE.MathUtils.damp(s.speed, targetSpeed, 4, dt);
    if (s.speed > 0.01) {
      s.pos.x += Math.sin(s.heading) * s.speed * dt;
      s.pos.z += Math.cos(s.heading) * s.speed * dt;
      bb.stepAcc += s.speed * dt;
      if (bb.stepAcc > 0.55) {
        bb.stepAcc = 0;
        sfx("step");
      }
      s.pos.x = THREE.MathUtils.clamp(s.pos.x, -70, 70);
      s.pos.z = THREE.MathUtils.clamp(s.pos.z, -60, 20);
      bb.idleSince = t;
    }
    s.pos.y = groundY(s.pos.x, s.pos.z);

    // ---- looking
    const head = new THREE.Vector3(s.pos.x, s.pos.y + HEAD_H[species], s.pos.z);
    const lookAtUser = s.voice !== "idle" || t < bb.lookCamUntil || bb.arrivedLook;
    if (lookAtUser) {
      s.look = s.look ?? new THREE.Vector3();
      s.look.copy(camera.position);
    } else if (hero) {
      s.look = null;
    } else if (bb.pointerStill > 5) {
      // cursor parked: glance around naturally
      s.look = s.look ?? new THREE.Vector3();
      s.look.set(s.pos.x + Math.sin(t * 0.5 + s.heading) * 4, s.pos.y + 1, s.pos.z + Math.cos(t * 0.37) * 4);
    } else {
      s.look = s.look ?? new THREE.Vector3();
      const d = camera.position.distanceTo(head);
      s.look.copy(camera.position).addScaledVector(ray, d);
    }
    const proj = head.clone().project(camera);
    s.noticed = Math.hypot(proj.x - pointer.x, proj.y - pointer.y) < 0.25 && proj.z < 1;

    // body follows the head when it can't turn further
    if (!target && s.posture === "stand" && Math.abs(s.bodyTurnWanted) > 0.45 && s.speed < 0.08) {
      s.heading += THREE.MathUtils.clamp(s.bodyTurnWanted, -1, 1) * dt * 1.3;
    }

    // little idle behaviours when nothing else is going on
    if (bb.sitUntil && t > bb.sitUntil && s.posture === "sit") {
      s.posture = "stand";
      bb.sitUntil = 0;
    }
    if (!hero && !target && !err && s.posture === "stand" && s.speed < 0.05 && t > bb.nextIdle && p.voice === "idle") {
      const tired = p.mood === "tired";
      const roll = Math.random();
      if (tired ? roll < 0.55 : roll < 0.15) shot("yawn");
      else if (roll < 0.4) shot("sniff");
      else if (roll < 0.6) shot("stretch");
      else if (roll < 0.8) {
        s.posture = "sit";
        bb.sitUntil = t + 7;
      } else bb.errand = { at: BALL.clone(), shot: "play", fired: false, t: 0 };
      bb.nextIdle = t + (tired ? 5 : 8) + Math.random() * 6;
    }

    // tired pets nod off when left alone
    if (p.mood === "tired" && s.posture === "stand" && !target && t - bb.idleSince > 14 && !hero) s.posture = "sleep";
    if (p.mood !== "tired" && s.posture === "sleep" && !target) bb.idleSince = t;

    // ---- marker + status text
    const m = p.marker.current;
    if (m) {
      const show = bb.mode === "goto" && !err && !calm;
      m.visible = bb.mode === "goto" && !err;
      if (m.visible) {
        m.position.set(bb.goal.x, groundY(bb.goal.x, bb.goal.z) + 0.08, bb.goal.z);
        const k = 1 + (show ? Math.sin(t * 5) * 0.12 : 0);
        m.scale.setScalar(k);
      }
    }
    setStatus(
      s.posture === "sleep"
        ? "sleeping"
        : s.posture === "sit"
          ? "sitting"
          : err
            ? err.shot === "eat"
              ? "heading to the bowl"
              : err.shot === "charge"
                ? "heading to the charger"
                : "chasing the ball"
            : bb.mode === "path"
              ? "walking the forest path"
              : bb.mode === "follow"
                ? "following your cursor"
                : bb.mode === "come"
                  ? "coming to you"
                  : bb.mode === "goto"
                    ? "walking to the marker"
                    : "resting",
    );
  });

  return null;
}
