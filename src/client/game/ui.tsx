import { useEffect, useState, type ReactNode } from 'react';
import { RULE_ACTIONS, type Action, type Claimant, type Clause, type Law, type Scenario } from '../../shared/types';
import { useReducedMotion } from '../kit/hooks';

export const ACTIONS: Action[] = RULE_ACTIONS as Action[];
export const actionLabel = (s: Scenario, a: Action): string =>
  a === 'first' ? 'Let in first' : a === 'special' ? `Give the ${s.specialLabel}` : 'Turn away';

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
  const label = `${s.claimantLabel}${c.troublemaker ? ' (fake guest)' : ''}: ${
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

export const CheatDots = ({ left, total = 5 }: { left: number; total?: number }) => (
  <span aria-label={`${left} of ${total} cheats left`} style={{ letterSpacing: 2 }}>
    {Array.from({ length: total }, (_, i) => (i < left ? '●' : '○')).join('')}
  </span>
);

/** One rule as a plain sentence. */
export const ruleText = (s: Scenario, c: Clause): string => {
  const t = traitOf(s, c.if);
  return `If ${s.claimantLabel} is ${t ? `${t.icon} ${t.label}` : '?'} → ${actionLabel(s, c.then)}`;
};

export const FIRST_COME = 'Everyone else: first come, first served.';

/** Rules as plain sentences. */
export const LawView = ({ s, law }: { s: Scenario; law: Law }) => (
  <div className="fp-display" style={{ fontSize: 14, lineHeight: 1.6 }}>
    {law.clauses.map((c, i) => (
      <div key={i}>{ruleText(s, c)}</div>
    ))}
    <div className="fp-muted">{FIRST_COME}</div>
  </div>
);

/** Compact per-tag +/- values. */
export const TagLegend = ({ s, onTap }: { s: Scenario; onTap?: () => void }) => (
  <div className="fp-row" style={{ flexWrap: 'wrap', gap: 6 }}>
    {s.traits.map((t) => (
      <button key={t.id} className="fp-chip" style={{ fontSize: 13 }} onClick={onTap} aria-label={`${t.label}: +${s.values.perTrait[t.id] ?? 0} if seated, minus ${s.values.turnAwayPenalty[t.id] ?? 0} if turned away`}>
        {t.icon} +{s.values.perTrait[t.id] ?? 0} / −{s.values.turnAwayPenalty[t.id] ?? 0}
      </button>
    ))}
  </div>
);

/** Points table generated from the scenario. */
export const PointsTable = ({ s }: { s: Scenario }) => {
  const m = traitOf(s, s.mandate.specialTo);
  return (
    <div className="fp-display" style={{ fontSize: 14, lineHeight: 1.7 }}>
      <div>+{s.values.filled} per {s.claimantLabel} seated</div>
      {s.traits.map((t) => (
        <div key={t.id}>
          {t.icon} {t.label}: +{s.values.perTrait[t.id] ?? 0} if seated, −{s.values.turnAwayPenalty[t.id] ?? 0} if turned away
        </div>
      ))}
      <div>
        ⚖ −{s.mandate.penalty} if a {m?.icon} {s.claimantLabel} doesn&apos;t get the {s.specialLabel}
      </div>
    </div>
  );
};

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

/** Bump to reset everyone's local progress (matches server SEASON). */
const LS_SEASON = 's1:';

/** localStorage that never throws. */
export const lsGet = (k: string): string | null => {
  try {
    return localStorage.getItem(LS_SEASON + k);
  } catch {
    return null;
  }
};
export const lsSet = (k: string, v: string): void => {
  try {
    localStorage.setItem(LS_SEASON + k, v);
  } catch {
    /* ignore */
  }
};

/** Gold coach-mark card with a dismiss button. */
export const Coach = ({ text, onDone, label = 'Got it' }: { text: string; onDone: () => void; label?: string }) => (
  <div className="fp-card fp-row" role="status" style={{ justifyContent: 'space-between', borderColor: 'var(--gold)', borderWidth: 2 }}>
    <span className="fp-display" style={{ fontWeight: 700, fontSize: 14 }}>
      {text}
    </span>
    <button className="fp-btn" style={{ minWidth: 44, minHeight: 44 }} onClick={onDone}>
      {label}
    </button>
  </div>
);

/** One-line instruction at the top of a step. With `coachKey`, shows highlighted with "Got it" the first time. */
export const StepHead = ({ text, sub, coachKey }: { text: string; sub?: string; coachKey?: string }) => {
  const key = coachKey ? `fp:coach:${coachKey}` : null;
  const [seen, setSeen] = useState(() => !key || lsGet(key) === '1');
  const dismiss = () => {
    if (key) lsSet(key, '1');
    setSeen(true);
  };
  return (
    <div style={{ marginBottom: 10 }}>
      {seen ? (
        <div className="fp-display" style={{ fontWeight: 700, fontSize: 16 }}>
          {text}
        </div>
      ) : (
        <Coach text={text} onDone={dismiss} />
      )}
      {sub && (
        <div className="fp-muted" style={{ fontSize: 14, marginTop: 2 }}>
          {sub}
        </div>
      )}
    </div>
  );
};
