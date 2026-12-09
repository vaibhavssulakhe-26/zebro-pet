import { DEFAULT_LOOK, Look, bodyHex, eyeHex } from "@/lib/customize";
import type { Mood } from "@/lib/types";

const EYE: Record<Mood, { h: number; tilt: number }> = {
  hungry: { h: 26, tilt: 14 },
  tired: { h: 9, tilt: 0 },
  lonely: { h: 24, tilt: 9 },
  neutral: { h: 28, tilt: 0 },
  happy: { h: 28, tilt: 0 },
  ecstatic: { h: 30, tilt: 0 },
};

const MOUTH: Record<Mood, string> = {
  hungry: "M82 128 Q100 112 118 128",
  tired: "M88 124 L112 124",
  lonely: "M84 127 Q100 116 116 127",
  neutral: "M88 123 L112 123",
  happy: "M80 118 Q100 140 120 118",
  ecstatic: "M76 116 Q100 148 124 116",
};

// Plain SVG stand-in for when WebGL isn't available.
export default function RobotFallback({ mood, stage = 1, look = DEFAULT_LOOK }: { mood: Mood; stage?: 1 | 2 | 3; look?: Look }) {
  const body = bodyHex(look.bodyColor);
  const eyeColor = eyeHex(look.eyeColor);
  const accent = stage === 1 ? "#22D3EE" : stage === 2 ? "#7C3AED" : "#F472B6";
  const eye = EYE[mood];
  const glow = mood === "tired" ? 0.45 : 1;
  return (
    <div className="absolute inset-0 grid place-items-center">
      <svg viewBox="0 0 200 260" className="h-[85%] max-h-[420px] animate-[bob_3s_ease-in-out_infinite] motion-reduce:animate-none" role="img" aria-label={`Your robot pet looks ${mood}`}>
        <line x1="100" y1="22" x2="100" y2="42" stroke="#8892b8" strokeWidth="3" />
        <circle cx="100" cy="18" r={stage === 1 ? 6 : 9} fill={accent} />
        <rect x="45" y="42" width="110" height="100" rx="26" fill={body} stroke={accent} strokeOpacity="0.6" strokeWidth="2" />
        <rect x="58" y="56" width="84" height="72" rx="12" fill="#050816" />
        {[-1, 1].map((side) => (
          <g key={side} opacity={glow}>
            <rect x={100 + side * 24 - 8} y={92 - eye.h} width="16" height={eye.h} rx="8" fill={eyeColor} />
            {eye.tilt > 0 && (
              <rect x={100 + side * 24 - 12} y={92 - eye.h - 6} width="24" height="10" fill="#050816" transform={`rotate(${side * -eye.tilt} ${100 + side * 24} ${92 - eye.h})`} />
            )}
          </g>
        ))}
        <path d={MOUTH[mood]} stroke={eyeColor} strokeWidth="4" strokeLinecap="round" fill="none" opacity={glow} />
        <rect x="62" y="150" width="76" height="64" rx="16" fill={body} stroke={accent} strokeOpacity="0.6" strokeWidth="2" />
        <circle cx="100" cy="178" r="8" fill={accent} />
        {look.accessory === "scarf" && <rect x="56" y="140" width="88" height="14" rx="7" fill="#f97316" />}
        {look.accessory === "goggles" && (
          <g>
            <rect x="45" y="50" width="110" height="10" rx="4" fill="#3f3f46" />
            <circle cx="76" cy="55" r="11" fill="#71717a" /><circle cx="76" cy="55" r="7" fill={eyeColor} opacity="0.8" />
            <circle cx="124" cy="55" r="11" fill="#71717a" /><circle cx="124" cy="55" r="7" fill={eyeColor} opacity="0.8" />
          </g>
        )}
        {look.accessory === "headphones" && (
          <g fill="none" stroke="#27272a" strokeWidth="6">
            <path d="M42 92 A58 58 0 0 1 158 92" />
            <rect x="34" y="78" width="14" height="30" rx="6" fill="#27272a" />
            <rect x="152" y="78" width="14" height="30" rx="6" fill="#27272a" />
          </g>
        )}
        {look.accessory === "antenna" && (
          <g>
            <path d="M128 42 q-6 -6 0 -10 q6 -4 0 -10 q-6 -6 0 -10" stroke="#a1a1aa" strokeWidth="3" fill="none" />
            <circle cx="128" cy="10" r="6" fill={eyeColor} />
          </g>
        )}
        <rect x="42" y="158" width="14" height="44" rx="7" fill={body} />
        <rect x="144" y="158" width="14" height="44" rx="7" fill={body} />
        <rect x="72" y="214" width="22" height="18" rx="6" fill="#10162f" />
        <rect x="106" y="214" width="22" height="18" rx="6" fill="#10162f" />
      </svg>
    </div>
  );
}
