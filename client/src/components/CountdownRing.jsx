import { motion } from 'motion/react';
import { formatCountdown, getCountdownProgress } from '../utils/time.js';

export function CountdownRing({ startTime, endTime, nowMs, size = 40 }) {
  const strokeWidth = 3;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = getCountdownProgress(startTime, endTime, nowMs);
  const offset = circumference * (1 - progress);
  const label = formatCountdown(endTime, nowMs);

  return (
    <div className="inline-flex items-center gap-2">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-neutral-200 dark:text-neutral-800"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="text-indigo-600 dark:text-indigo-400"
        />
      </svg>
      <span className="tabular-nums text-xs font-semibold text-neutral-900 dark:text-neutral-100">
        {label}
      </span>
    </div>
  );
}
