import { AppError } from './AppError.js';

export const SLOT_MINUTES = 30;
export const SLOT_MS = SLOT_MINUTES * 60 * 1000;
export const MAX_SLOTS_PER_BOOKING = 24; // 12 hours max

export function floorToSlot(date = new Date()) {
  const ms = date.getTime();
  return new Date(Math.floor(ms / SLOT_MS) * SLOT_MS);
}

export function isAlignedToSlot(date) {
  return Number.isFinite(date.getTime()) && date.getTime() % SLOT_MS === 0;
}

export function buildSlots(startTime, endTime, now = new Date()) {
  const start = new Date(startTime);
  const end = new Date(endTime);

  if (!isAlignedToSlot(start) || !isAlignedToSlot(end)) {
    throw new AppError(
      'Start and end times must be aligned to 30-minute UTC boundaries (:00 or :30).',
      400,
      'UNALIGNED_SLOT_TIME'
    );
  }

  if (end.getTime() <= start.getTime()) {
    throw new AppError('End time must be after start time.', 400, 'INVALID_TIME_RANGE');
  }

  const currentSlot = floorToSlot(now);
  if (start.getTime() < currentSlot.getTime()) {
    throw new AppError('Cannot book a time window in the past.', 400, 'PAST_BOOKING_TIME');
  }

  if (end.getTime() <= now.getTime()) {
    throw new AppError('End time must be in the future.', 400, 'PAST_BOOKING_TIME');
  }

  const slotCount = (end.getTime() - start.getTime()) / SLOT_MS;
  if (slotCount > MAX_SLOTS_PER_BOOKING) {
    throw new AppError(
      `Booking cannot exceed ${MAX_SLOTS_PER_BOOKING / 2} hours (${MAX_SLOTS_PER_BOOKING} slots).`,
      400,
      'BOOKING_TOO_LONG'
    );
  }

  const slots = [];
  for (let i = 0; i < slotCount; i += 1) {
    slots.push(new Date(start.getTime() + i * SLOT_MS));
  }
  return slots;
}
