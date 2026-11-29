import { useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import { api } from '../kit/api';
import { BottomSheet } from '../kit/BottomSheet';
import { Stamp } from '../kit/Stamp';
import { haptic } from '../kit/hooks';
import { useGame } from './ctx';
import { bestSeatingScore, scoreSeating } from './engine';
import { Receipt } from './Receipt';
import { Coach, PointsTable, StepHead, Token, lsGet, lsSet, traitOf, useCountUp } from './ui';

const COACH_KEY = 'fp:coach:seat';

/** Step 1: the Doorman. Seat tonight's guests by hand. Purely client-side. */
export const Seat = () => {
  const g = useGame();
  const s = g.scenario;
  const queue = s.baseQueue;
  const nNormal = s.resources.normal;
  const mand = traitOf(s, s.mandate.specialTo);
  const mi = mand?.icon ?? '';
  const total = nNormal + 1; // last slot = special
  const [slots, setSlots] = useState<(string | null)[]>(() => Array.from({ length: total }, () => null));
  const [sel, setSel] = useState(0);
  const [done, setDone] = useState<{ score: number; best: number } | null>(null);
  const [info, setInfo] = useState(false);
  const [coachOn, setCoachOn] = useState(() => !g.me?.onboarded && lsGet(COACH_KEY) !== '1');
  const [hint, setHint] = useState('');

  const byId = useMemo(() => new Map(queue.map((c) => [c.id, c])), [queue]);
  const seating = useMemo(
    () => ({ special: slots[nNormal] ?? null, normal: slots.slice(0, nNormal).filter((x): x is string => !!x) }),
    [slots, nNormal],
  );
  const live = useMemo(() => scoreSeating(s, queue, seating), [s, queue, seating]);
  const liveShown = useCountUp(live.score);
  const seatedIds = new Set(slots.filter((x): x is string => !!x));
  const waiting = queue.filter((c) => !seatedIds.has(c.id));
  const anySeated = seatedIds.size > 0;

  const nextEmpty = (arr: (string | null)[], from: number): number => {
    for (let k = 1; k <= total; k++) {
      const i = (from + k) % total;
      if (!arr[i]) return i;
    }
    return from;
  };

  const seatGuest = (id: string) => {
    if (done) return;
    setHint('');
    let at = sel;
    if (slots[at]) {
      at = nextEmpty(slots, at);
      if (slots[at]) return setHint('All rooms are full. Tap a room to free it.');
    }
    const next = slots.map((x, i) => (i === at ? id : x));
    setSlots(next);
    setSel(nextEmpty(next, at));
    haptic(8);
  };
  const tapSlot = (i: number) => {
    if (done) return;
    setHint('');
    if (slots[i]) setSlots((a) => a.map((x, j) => (j === i ? null : x)));
    setSel(i);
  };

  const finishCoach = () => {
    lsSet(COACH_KEY, '1');
    setCoachOn(false);
  };

  const open = () => {
    const best = bestSeatingScore(s, queue);
    setDone({ score: live.score, best });
    const prev = g.seat.best;
    g.setSeat({ done: true, best: prev === null ? live.score : Math.max(prev, live.score) });
    if (g.me && !g.me.onboarded) {
      void api.onboarded().catch(() => undefined);
      g.setMe((m) => (m ? { ...m, onboarded: true } : m));
    }
    finishCoach();
  };
  const retry = () => {
    setDone(null);
    setSlots(Array.from({ length: total }, () => null));
    setSel(0);
  };

  const slotBox = (i: number) => {
    const id = slots[i];
    const c = id ? byId.get(id) : undefined;
    const special = i === nNormal;
    const selected = !done && sel === i;
    const name = special ? `${mi} ${s.specialLabel}` : `${s.normalLabel} ${i + 1}`;
    return (
      <div key={i} style={{ flex: '1 1 44px', minWidth: 44, maxWidth: 72, textAlign: 'center' }}>
        <button
          onClick={() => tapSlot(i)}
          disabled={!!done}
          aria-label={c ? `${name}: seated. Tap to send back.` : `${name}: empty${selected ? ', selected' : ''}`}
          aria-pressed={selected}
          style={{
            width: '100%',
            height: 56,
            minWidth: 44,
            borderRadius: 10,
            border: `2px ${c ? 'solid' : 'dashed'} ${special ? 'var(--gold)' : selected ? 'var(--ink)' : 'var(--ink-muted)'}`,
            outline: selected ? '3px solid var(--carbon-blue)' : 'none',
            outlineOffset: 1,
            background: 'var(--paper)',
            display: 'grid',
            placeItems: 'center',
            padding: 0,
            cursor: 'pointer',
          }}
        >
          {c ? (
            <Token key={c.id} s={s} c={c} pop />
          ) : (
            <span aria-hidden style={{ fontSize: 20, opacity: 0.45 }}>
              {special ? mi : '+'}
            </span>
          )}
        </button>
        <div className="fp-muted" style={{ fontSize: 11, lineHeight: 1.2, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {special ? `${mi} ${s.specialLabel}` : s.normalLabel}
        </div>
      </div>
    );
  };

  const perfect = done !== null && done.score >= done.best;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '12px 12px 8px' }}>
        <StepHead text="Tonight's guests. Tap who gets a room." />
        {coachOn && (
          <div style={{ marginBottom: 10 }}>
            <Coach
              text={anySeated ? `${mi} guests need the ${mi} ${s.specialLabel}, or you get sued.` : 'Tap a guest to give them a room.'}
              onDone={finishCoach}
              label="Skip"
            />
          </div>
        )}

        <div className="fp-label">Rooms</div>
        <div className="fp-row" style={{ gap: 6, margin: '6px 0 12px', alignItems: 'flex-start' }}>
          {Array.from({ length: total }, (_, i) => slotBox(i))}
        </div>

        <div className="fp-row" style={{ justifyContent: 'space-between' }}>
          <div className="fp-label">In line ({waiting.length})</div>
          <button className="fp-btn" style={{ minHeight: 44, minWidth: 44, padding: '0 8px', border: 0, background: 'none' }} aria-label="What do the tags mean?" onClick={() => setInfo(true)}>
            <Info size={18} /> <span style={{ fontSize: 13 }}>Tags</span>
          </button>
        </div>
        <div className="fp-row" style={{ flexWrap: 'wrap', gap: 8, minHeight: 52, padding: '2px 0 4px' }}>
          {waiting.map((c) => (
            <Token key={c.id} s={s} c={c} onClick={() => seatGuest(c.id)} />
          ))}
          {waiting.length === 0 && (
            <span className="fp-muted" style={{ fontSize: 14 }}>
              Everyone has a room.
            </span>
          )}
        </div>
        <div className="fp-muted" style={{ fontSize: 13 }} aria-live="polite">
          {hint || 'Guests left in line are turned away.'}
        </div>

        {done && (
          <div className="fp-card" style={{ marginTop: 12 }} role="status">
            <Receipt sim={live} />
            <div className="fp-display" style={{ fontSize: 14, marginTop: 8 }}>
              Best possible: {done.best}
            </div>
            <div className="fp-row" style={{ justifyContent: 'space-between', marginTop: 10 }}>
              {perfect ? (
                <Stamp kind="PERFECT NIGHT" large />
              ) : (
                <span className="fp-muted" style={{ fontSize: 14 }}>
                  {done.best - done.score} short of perfect.
                </span>
              )}
              <button className="fp-btn" style={{ minHeight: 44 }} onClick={retry}>
                Try again
              </button>
            </div>
          </div>
        )}
      </div>

      <div style={{ flex: 'none', padding: '8px 12px', borderTop: '1px solid var(--rule)', background: 'var(--paper-2)' }}>
        {done ? (
          <button className="fp-btn fp-primary" style={{ width: '100%', minHeight: 56 }} onClick={() => g.go('note')}>
            Next: leave a note for tonight →
          </button>
        ) : (
          <>
            <div className="fp-row" style={{ justifyContent: 'space-between', marginBottom: 6, fontSize: 14 }}>
              <span className="fp-display">
                Score so far: <b>{liveShown}</b>
              </span>
              {live.lawsuit && anySeated && <span style={{ color: 'var(--stamp-red)' }}>⚖ Lawsuit −{s.mandate.penalty}</span>}
            </div>
            <button className="fp-btn fp-primary" style={{ width: '100%', minHeight: 56, fontSize: 18 }} onClick={open}>
              Open the doors
            </button>
          </>
        )}
      </div>

      <BottomSheet open={info} onClose={() => setInfo(false)} title="Tags and points">
        <div style={{ display: 'grid', gap: 8 }}>
          {s.traits.map((t) => (
            <div key={t.id} className="fp-row">
              <span style={{ fontSize: 22 }}>{t.icon}</span>
              <span>
                <b>{t.label}</b>
                <span className="fp-muted" style={{ display: 'block', fontSize: 14 }}>
                  {t.blurb}
                </span>
              </span>
            </div>
          ))}
          <PointsTable s={s} />
        </div>
      </BottomSheet>
    </div>
  );
};
