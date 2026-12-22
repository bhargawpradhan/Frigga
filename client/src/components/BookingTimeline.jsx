import { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  floorToSlotMs,
  formatLocalTime,
  getLocalTimeZoneLabel,
  SLOT_MS
} from '../utils/time.js';

const TOTAL_SLOTS = 48; // 24 hours in 30-minute increments
const MAX_SELECTABLE_SLOTS = 24;

export function BookingTimeline({ bookings = [], selection, onSelectRange }) {
  const [dragAnchor, setDragAnchor] = useState(null);
  const [keyboardAnchor, setKeyboardAnchor] = useState(null);
  const buttonRefs = useRef([]);

  const baseMs = useMemo(() => floorToSlotMs(Date.now()), []);
  const tzLabel = useMemo(() => getLocalTimeZoneLabel(), []);

  const slots = useMemo(() => {
    const bookedMap = new Map();
    for (const b of bookings) {
      if (b.status !== 'active') continue;
      for (const s of b.slots || []) {
        bookedMap.set(new Date(s).getTime(), b);
      }
    }

    return Array.from({ length: TOTAL_SLOTS }, (_, index) => {
      const startMs = baseMs + index * SLOT_MS;
      const endMs = startMs + SLOT_MS;
      const booking = bookedMap.get(startMs) || null;
      return {
        index,
        startMs,
        endMs,
        booking,
        isBooked: Boolean(booking)
      };
    });
  }, [baseMs, bookings]);

  const clampContiguousFreeRange = (anchorIdx, targetIdx) => {
    const step = targetIdx >= anchorIdx ? 1 : -1;
    let endIdx = anchorIdx;
    let count = 1;

    while (endIdx !== targetIdx && count < MAX_SELECTABLE_SLOTS) {
      const nextIdx = endIdx + step;
      if (nextIdx < 0 || nextIdx >= slots.length) break;
      if (slots[nextIdx].isBooked) break;
      endIdx = nextIdx;
      count += 1;
    }

    const minIdx = Math.min(anchorIdx, endIdx);
    const maxIdx = Math.max(anchorIdx, endIdx);
    return {
      startIndex: minIdx,
      endIndex: maxIdx,
      startTime: new Date(slots[minIdx].startMs).toISOString(),
      endTime: new Date(slots[maxIdx].endMs).toISOString(),
      slotCount: maxIdx - minIdx + 1
    };
  };

  const handlePointerDown = (idx, e) => {
    if (slots[idx].isBooked) return;
    e.preventDefault();
    setDragAnchor(idx);
    setKeyboardAnchor(null);
    onSelectRange(clampContiguousFreeRange(idx, idx));
  };

  const handlePointerMove = (e) => {
    if (dragAnchor === null) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const slotBtn = el?.closest?.('[data-slot-index]');
    if (!slotBtn) return;
    const idx = Number(slotBtn.getAttribute('data-slot-index'));
    if (!Number.isNaN(idx)) {
      onSelectRange(clampContiguousFreeRange(dragAnchor, idx));
    }
  };

  const handlePointerUp = () => {
    if (dragAnchor !== null) {
      setDragAnchor(null);
    }
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Escape') {
      setKeyboardAnchor(null);
      onSelectRange(null);
      return;
    }

    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = Math.min(TOTAL_SLOTS - 1, idx + 1);
    if (e.key === 'ArrowLeft') nextIdx = Math.max(0, idx - 1);
    if (e.key === 'ArrowDown') nextIdx = Math.min(TOTAL_SLOTS - 1, idx + 4);
    if (e.key === 'ArrowUp') nextIdx = Math.max(0, idx - 4);

    if (nextIdx !== null) {
      e.preventDefault();
      buttonRefs.current[nextIdx]?.focus();
      if (e.shiftKey && keyboardAnchor !== null && !slots[nextIdx].isBooked) {
        onSelectRange(clampContiguousFreeRange(keyboardAnchor, nextIdx));
      }
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (slots[idx].isBooked) return;
      if (keyboardAnchor === null) {
        setKeyboardAnchor(idx);
        onSelectRange(clampContiguousFreeRange(idx, idx));
      } else {
        onSelectRange(clampContiguousFreeRange(keyboardAnchor, idx));
        setKeyboardAnchor(null);
      }
    }
  };

  const isSelected = (idx) =>
    Boolean(selection && idx >= selection.startIndex && idx <= selection.endIndex);

  return (
    <div
      className="rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            24-Hour Booking Timeline
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Drag, tap, or use arrow keys + Enter to select 30-minute slots ({tzLabel}).
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-neutral-600 dark:text-neutral-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-neutral-300 bg-white dark:border-neutral-700 dark:bg-neutral-950" />
            Free
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" />
            Selected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-neutral-200 dark:bg-neutral-800" />
            Booked
          </span>
        </div>
      </div>

      <div
        role="grid"
        aria-label="30-minute booking slots"
        className="grid select-none grid-cols-2 gap-1.5 touch-none sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8"
      >
        {slots.map((slot) => {
          const selected = isSelected(slot.index);
          const timeLabel = formatLocalTime(slot.startMs);

          return (
            <motion.button
              key={slot.startMs}
              ref={(el) => {
                buttonRefs.current[slot.index] = el;
              }}
              type="button"
              data-slot-index={slot.index}
              disabled={slot.isBooked}
              whileTap={slot.isBooked ? undefined : { scale: 0.97 }}
              aria-pressed={selected}
              aria-label={
                slot.isBooked
                  ? `${timeLabel} booked by ${slot.booking?.user?.name || 'another developer'}`
                  : `${timeLabel} available`
              }
              title={
                slot.isBooked
                  ? `${timeLabel} — ${slot.booking?.user?.name || 'Booked'} (${slot.booking?.branch})`
                  : `${timeLabel} – ${formatLocalTime(slot.endMs)}`
              }
              onPointerDown={(e) => handlePointerDown(slot.index, e)}
              onKeyDown={(e) => handleKeyDown(slot.index, e)}
              className={`relative min-h-[44px] overflow-hidden rounded-md border px-2 py-2 text-left transition-colors ${
                slot.isBooked
                  ? 'cursor-not-allowed border-neutral-200 bg-neutral-100 text-neutral-500 dark:border-neutral-800 dark:bg-neutral-800/70 dark:text-neutral-400'
                  : selected
                  ? 'border-indigo-600 text-white'
                  : 'border-neutral-200 bg-white text-neutral-800 hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-200 dark:hover:border-indigo-500/60'
              }`}
            >
              {selected && (
                <motion.span
                  layout={false}
                  initial={{ opacity: 0.6, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 bg-indigo-600"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10 block tabular-nums text-xs font-medium">
                {timeLabel}
              </span>
              <span className="relative z-10 block truncate text-[10px] opacity-85">
                {slot.isBooked ? slot.booking?.user?.name?.split(' ')[0] || 'Booked' : 'Free'}
              </span>
            </motion.button>
          );
        })}
      </div>

      <div className="sr-only" aria-live="polite">
        {selection
          ? `Selected ${formatLocalTime(selection.startTime)} to ${formatLocalTime(
              selection.endTime
            )}, ${selection.slotCount * 30} minutes.`
          : 'No time slots selected.'}
      </div>
    </div>
  );
}
