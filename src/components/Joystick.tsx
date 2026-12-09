"use client";

import { useRef } from "react";

// Touch joystick. Writes a -1..1 vector into the ref it is given.
export default function Joystick({ value }: { value: React.RefObject<{ x: number; y: number }> }) {
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const R = 48;

  const move = (e: React.PointerEvent) => {
    const b = base.current?.getBoundingClientRect();
    if (!b || !knob.current) return;
    let dx = e.clientX - (b.left + b.width / 2);
    let dy = e.clientY - (b.top + b.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) {
      dx = (dx / len) * R;
      dy = (dy / len) * R;
    }
    knob.current.style.transform = `translate(${dx}px, ${dy}px)`;
    value.current!.x = dx / R;
    value.current!.y = dy / R;
  };
  const end = () => {
    if (knob.current) knob.current.style.transform = "translate(0,0)";
    value.current!.x = 0;
    value.current!.y = 0;
  };

  return (
    <div
      ref={base}
      role="application"
      aria-label="Movement joystick"
      className="relative h-32 w-32 touch-none select-none rounded-full border border-neon/40 bg-ink/50 backdrop-blur"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={(e) => e.buttons && move(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div ref={knob} className="absolute left-1/2 top-1/2 -ml-7 -mt-7 h-14 w-14 rounded-full bg-gradient-to-br from-neon to-violet shadow-[0_0_20px_#22d3ee88]" />
    </div>
  );
}
