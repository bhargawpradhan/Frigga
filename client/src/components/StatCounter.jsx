import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';

export function StatCounter({ value, label, sublabel }) {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(prefersReduced ? value : 0);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      return;
    }

    let frameId;
    const duration = 350;
    const start = performance.now();
    const from = display;
    const delta = value - from;

    if (delta === 0) return;

    function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + delta * eased));
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      }
    }

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, prefersReduced]);

  return (
    <div className="rounded-lg border border-neutral-200 bg-white px-4 py-3 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
        {label}
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="tabular-nums text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
          {display}
        </span>
        {sublabel && (
          <span className="text-xs text-neutral-500 dark:text-neutral-400">{sublabel}</span>
        )}
      </div>
    </div>
  );
}
