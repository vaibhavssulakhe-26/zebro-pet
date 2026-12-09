"use client";

import {
  ACCESSORIES,
  BODY_COLORS,
  EYE_COLORS,
  Look,
  PERSONALITIES,
} from "@/lib/customize";

interface Props {
  look: Look;
  onLook: (l: Look) => void;
  personality?: string;
  onPersonality?: (p: string) => void;
}

function Swatches<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly { id: T; label: string; hex: string }[];
  value: string;
  onChange: (id: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={legend}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={value === o.id}
            aria-label={o.label}
            title={o.label}
            onClick={() => onChange(o.id)}
            className={`h-10 w-10 rounded-full border-2 transition ${
              value === o.id ? "scale-110 border-white shadow-[0_0_14px_var(--c)]" : "border-white/20"
            }`}
            style={{ background: o.hex, ["--c" as string]: o.hex }}
          />
        ))}
      </div>
    </fieldset>
  );
}

function Chips({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={legend}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={value === o.id}
            onClick={() => onChange(o.id)}
            className={`min-h-[40px] rounded-full border px-3 text-sm capitalize ${
              value === o.id ? "border-neon bg-neon/15 text-neon" : "border-white/20 text-slate-300"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export default function Customizer({ look, onLook, personality, onPersonality }: Props) {
  return (
    <div className="space-y-4 text-left">
      <Swatches legend="Body color" options={BODY_COLORS} value={look.bodyColor} onChange={(bodyColor) => onLook({ ...look, bodyColor })} />
      <Swatches legend="Eye glow" options={EYE_COLORS} value={look.eyeColor} onChange={(eyeColor) => onLook({ ...look, eyeColor })} />
      <Chips legend="Accessory" options={ACCESSORIES} value={look.accessory} onChange={(accessory) => onLook({ ...look, accessory: accessory as Look["accessory"] })} />
      {onPersonality && (
        <Chips
          legend="Personality"
          options={PERSONALITIES.map((p) => ({ id: p, label: p }))}
          value={personality ?? ""}
          onChange={onPersonality}
        />
      )}
    </div>
  );
}
