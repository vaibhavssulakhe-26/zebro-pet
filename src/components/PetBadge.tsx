import { ACCESSORIES, bodyHex, eyeHex } from "@/lib/customize";

interface Props {
  bodyColor: string;
  eyeColor: string;
  accessory: string;
}

// Small color chip: body color with an eye-glow dot, plus the accessory name.
export default function PetBadge({ bodyColor, eyeColor, accessory }: Props) {
  const acc = ACCESSORIES.find((a) => a.id === accessory);
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className="grid h-6 w-6 place-items-center rounded-full border border-white/30"
        style={{ background: bodyHex(bodyColor) }}
        aria-hidden
      >
        <span className="h-2 w-2 rounded-full" style={{ background: eyeHex(eyeColor), boxShadow: `0 0 6px ${eyeHex(eyeColor)}` }} />
      </span>
      {acc && acc.id !== "none" && <span className="mono text-xs text-slate-400">{acc.label}</span>}
    </span>
  );
}
