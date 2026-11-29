/** Day clock. Rollover at 00:00 UTC. Case Nº = day + 1. */
export const EPOCH = Date.UTC(2026, 10, 29); // 2026-11-29 00:00 UTC → Case Nº 1
export const DAY_MS = 86_400_000;

export const dayIndex = (now: number = Date.now()): number => Math.floor((now - EPOCH) / DAY_MS);
export const caseNumber = (day: number): number => day + 1;
export const dayStart = (day: number): number => EPOCH + day * DAY_MS;
export const msUntilRollover = (now: number = Date.now()): number => dayStart(dayIndex(now) + 1) - now;

/** "06:12:40" */
export const formatCountdown = (ms: number): string => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
};
