import { useEffect, useState } from 'react';
import { formatCountdown } from '../../shared/day';

/** Counts down from `ms` (anchored on mount; remount with a key to re-anchor). Returns remaining ms and "HH:MM:SS". */
export const useCountdown = (ms: number): { ms: number; text: string } => {
  const [end] = useState(() => Date.now() + ms);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, end - now);
  return { ms: left, text: formatCountdown(left) };
};

export const useMedia = (query: string): boolean => {
  const [m, setM] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const mq = matchMedia(query);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return m;
};

/** System color scheme (tokens.css already themes via media query; this is for JS needs). */
export const useTheme = (): 'light' | 'dark' => (useMedia('(prefers-color-scheme: dark)') ? 'dark' : 'light');
export const useReducedMotion = (): boolean => useMedia('(prefers-reduced-motion: reduce)');

export const haptic = (ms = 10): void => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* unsupported */
  }
};
