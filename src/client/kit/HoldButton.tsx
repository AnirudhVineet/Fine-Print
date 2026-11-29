import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { haptic } from './hooks';

/** Press-and-hold confirm (default 600 ms) with progress ring. Space/Enter hold also works. */
export const HoldButton = ({
  label,
  ariaLabel,
  onComplete,
  disabled = false,
  ms = 600,
  icon,
}: {
  label: string;
  ariaLabel: string;
  onComplete: () => void;
  disabled?: boolean;
  ms?: number;
  icon?: ReactNode;
}) => {
  const [p, setP] = useState(0);
  const [shake, setShake] = useState(false);
  const raf = useRef(0);
  const active = useRef(false);
  const done = useRef(onComplete);
  useEffect(() => {
    done.current = onComplete;
  });

  const stop = useCallback((cancelled: boolean) => {
    if (!active.current) return;
    active.current = false;
    cancelAnimationFrame(raf.current);
    setP(0);
    if (cancelled) {
      setShake(true);
      setTimeout(() => setShake(false), 320);
    }
  }, []);
  const start = useCallback(() => {
    if (disabled || active.current) return;
    active.current = true;
    haptic(8);
    const t0 = performance.now();
    const loop = (now: number) => {
      const f = Math.min(1, (now - t0) / ms);
      setP(f);
      if (f >= 1) {
        active.current = false;
        haptic(20);
        setP(0);
        done.current();
      } else raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
  }, [disabled, ms]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const C = 2 * Math.PI * 14;
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-disabled={disabled}
      className={`fp-hold ${shake ? 'fp-shake' : ''}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        start();
      }}
      onPointerUp={() => stop(true)}
      onPointerCancel={() => stop(true)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') stop(true);
      }}
      onBlur={() => stop(false)}
    >
      <span>{label}</span>
      <svg width="36" height="36" viewBox="0 0 36 36" className="fp-ring" aria-hidden>
        <circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="4" />
        <circle
          cx="18"
          cy="18"
          r="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - p)}
          strokeLinecap="round"
        />
      </svg>
      {icon}
    </div>
  );
};
