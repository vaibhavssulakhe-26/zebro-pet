"use client";

import { motion } from "framer-motion";

interface Props {
  label: string;
  value: number;
  color: string; // css color
  hint?: string;
}

export default function StatBar({ label, value, color, hint }: Props) {
  const low = value < 30;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="mono text-xs text-slate-300">
          {value}/100 {low && <span className="text-rose-300">low</span>}
        </span>
      </div>
      <div
        className="h-3 overflow-hidden rounded-full bg-white/10"
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        title={hint}
      >
        <motion.div
          className="h-full rounded-full"
          style={{ background: color, boxShadow: `0 0 12px ${color}` }}
          initial={false}
          animate={{ width: `${value}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
        />
      </div>
    </div>
  );
}
