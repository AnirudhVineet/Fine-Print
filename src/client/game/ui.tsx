import { useEffect, useState, type ReactNode } from 'react';
import type { Action, Claimant, Law, Scenario } from '../../shared/types';
import { describeClause } from './engine';
import { useReducedMotion } from '../kit/hooks';

export const ACTION_LABEL: Record<Action, string> = {
  first: 'Go first',
  special: 'Special',
  last: 'Go last',
  turnAway: 'Turn away',
};
export const ACTIONS: Action[] = ['first', 'special', 'last', 'turnAway'];

export const traitOf = (s: Scenario, id: string) => s.traits.find((t) => t.id === id);

/** Round claimant token: up to 2 trait icons. */
export const Token = ({
  s,
  c,
  onClick,
  pop,
}: {
  s: Scenario;
  c: Claimant | { traits: string[]; troublemaker?: boolean };
  onClick?: () => void;
  pop?: boolean;
}) => {
  const icons = c.traits.map((t) => traitOf(s, t)?.icon ?? '?');
  const label = `${s.claimantLabel}${c.troublemaker ? ' (weasel)' : ''}: ${
    c.traits.map((t) => traitOf(s, t)?.label ?? t).join(', ') || 'no traits'
  }`;
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      className={`fp-token ${c.troublemaker ? 'tm' : ''} ${pop ? 'fp-pop' : ''}`}
      aria-label={label}
      title={label}
      {...(onClick ? { onClick } : {})}
      style={{ fontSize: icons.length > 1 ? 13 : 18 }}
    >
      {icons.length ? icons.join('') : '🧳'}
      {c.troublemaker && (
        <span className="badge" aria-hidden>
          🦦
        </span>
      )}
    </Tag>
  );
};

export const SubpoenaDots = ({ left, total = 5 }: { left: number; total?: number }) => (
  <span aria-label={`${left} of ${total} subpoenas left`} style={{ letterSpacing: 2 }}>
    {Array.from({ length: total }, (_, i) => (i < left ? '●' : '○')).join('')}
  </span>
);

/** Law as a short list of clauses. */
export const LawView = ({ s, law }: { s: Scenario; law: Law }) => (
  <div className="fp-display" style={{ fontSize: 14, lineHeight: 1.6 }}>
    {law.clauses.map((c, i) => (
      <div key={i}>
        §{i + 1} {describeClause(s, c)}
      </div>
    ))}
    <div className="fp-muted">Otherwise: {law.fallback === 'arrival' ? 'arrival' : 'reverse arrival'}</div>
  </div>
);

let seq = 0;
export const nextKey = (): string => `k${++seq}`;

export const useCountUp = (target: number): number => {
  const reduced = useReducedMotion();
  const [v, setV] = useState(target);
  useEffect(() => {
    if (reduced) return;
    const from = v;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const f = Math.min(1, (now - t0) / 300);
      setV(Math.round(from + (target - from) * f));
      if (f < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, reduced]);
  return reduced ? target : v;
};

export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section style={{ marginTop: 16 }}>
    <div className="fp-label" style={{ marginBottom: 6 }}>
      {title}
    </div>
    {children}
  </section>
);

export const useAsync = <T,>(fn: () => Promise<T>, deps: unknown[]) => {
  const [data, setData] = useState<T | null>(null);
  const [err, setErr] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    fn().then(
      (d) => live && setData(d),
      () => live && setErr(true),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return {
    data,
    err,
    retry: () => {
      setErr(false);
      setTick((t) => t + 1);
    },
    setData,
  };
};
