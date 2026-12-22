export const SLOT_MINUTES = 30;
export const SLOT_MS = SLOT_MINUTES * 60 * 1000;

export function floorToSlotMs(ms = Date.now()) {
  return Math.floor(ms / SLOT_MS) * SLOT_MS;
}

export function formatLocalTime(isoOrMs) {
  const d = new Date(isoOrMs);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatLocalDateTime(isoOrMs) {
  const d = new Date(isoOrMs);
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function getLocalTimeZoneLabel() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
  } catch {
    return 'Local';
  }
}

export function formatCountdown(endIso, nowMs = Date.now()) {
  const diff = new Date(endIso).getTime() - nowMs;
  if (diff <= 0) return '00:00';
  const totalSeconds = Math.floor(diff / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export function getCountdownProgress(startIso, endIso, nowMs = Date.now()) {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  const total = end - start;
  if (total <= 0) return 1;
  const remaining = Math.max(0, end - nowMs);
  return Math.min(1, remaining / total);
}
