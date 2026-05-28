import { motion } from "framer-motion";

interface Props {
  value: number; // 0-100
  size?: number;
  thickness?: number;
  label?: string;
  color?: string;
}

export function MetricRing({
  value,
  size = 84,
  thickness = 8,
  label,
  color = "#a78bfa",
}: Props) {
  const v = Math.max(0, Math.min(100, value));
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - v / 100);
  return (
    <div className="inline-flex flex-col items-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={thickness}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      </svg>
      <div className="-mt-[58px] text-center">
        <div className="font-mono text-xl font-bold tabular-nums">
          {Math.round(v)}
        </div>
      </div>
      {label && (
        <div className="mt-6 text-[10px] uppercase tracking-widest text-ink-400">
          {label}
        </div>
      )}
    </div>
  );
}
