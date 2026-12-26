// Database-issued, one-time individual Pro trial window; never use client-writable profile dates.
export const INDIVIDUAL_TRIAL_DAYS = 30;
export const INDIVIDUAL_TRIAL_CREDITS = 10;
const DAY_MS = 86_400_000;
export function trialWindow(startedAt: string | null | undefined, now = Date.now()) {
  const start = Date.parse(startedAt || "");
  if (!Number.isFinite(start) || start > now) return null;
  const end = start + INDIVIDUAL_TRIAL_DAYS * DAY_MS;
  return { startedAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString(), active: now < end };
}
