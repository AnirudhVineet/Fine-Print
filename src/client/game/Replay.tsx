import { useEffect, useState } from 'react';
import { BottomSheet } from '../kit/BottomSheet';
import { Stamp } from '../kit/Stamp';
import { useReducedMotion, haptic } from '../kit/hooks';
import { Weasel } from './art';
import { Token, traitOf } from './ui';
import { useGame, type ReplayReq } from './ctx';

const Line = ({ l, v }: { l: string; v: number }) => (
  <div className="fp-row" style={{ justifyContent: 'space-between' }}>
    <span>{l}</span>
    <span>{v >= 0 ? `+${v}` : `−${-v}`}</span>
  </div>
);

const Body = ({ req, close }: { req: ReplayReq; close: () => void }) => {
  const { scenario: s } = useGame();
  const reduced = useReducedMotion();
  const { sim } = req;
  const n = sim.steps.length;
  const [k, setK] = useState(reduced ? n : 0);
  const [fast, setFast] = useState(false);
  const per = Math.min(350, 3600 / Math.max(n, 1)) / (fast ? 2 : 1);
  useEffect(() => {
    if (k >= n) return;
    const t = setTimeout(() => {
      setK(k + 1);
      haptic(6);
    }, per);
    return () => clearTimeout(t);
  }, [k, n, per]);

  const done = sim.steps.slice(0, k);
  const byId = new Map(sim.queue.map((c) => [c.id, c]));
  const placed = new Set(done.map((d) => d.claimantId));
  const slots: (string | null)[] = Array.from({ length: s.resources.normal }, () => null);
  let special: string | null = null;
  const rejected: string[] = [];
  for (const d of done) {
    if (d.to === 'normal') slots[d.slot] = d.claimantId;
    else if (d.to === 'special') special = d.claimantId;
    else rejected.push(d.claimantId);
  }
  const waiting = sim.queue.filter((c) => !placed.has(c.id));
  const last = done[done.length - 1];
  const finished = k >= n;
  const seated = sim.steps.filter((d) => d.to !== 'rejected').length;
  const tok = (id: string | null, pop = false) => {
    const c = id ? byId.get(id) : undefined;
    return c ? <Token s={s} c={c} pop={pop} /> : null;
  };
  const slotBox = (id: string | null, gold: boolean, key: string) => (
    <div
      key={key}
      style={{
        width: 56,
        height: 56,
        border: `2px ${id ? 'solid' : 'dashed'} ${gold ? 'var(--gold)' : 'var(--ink-muted)'}`,
        borderRadius: 10,
        display: 'grid',
        placeItems: 'center',
        background: 'var(--paper)',
      }}
    >
      {tok(id, id === last?.claimantId)}
    </div>
  );
  return (
    <div onClick={() => setK(n)} style={{ cursor: finished ? 'default' : 'pointer' }}>
      <div className="fp-display" style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>
        {req.title}
      </div>
      <div className="fp-label">{s.normalLabel}s</div>
      <div className="fp-row" style={{ flexWrap: 'wrap', margin: '6px 0 2px' }}>
        {slots.map((id, i) => slotBox(id, false, `n${i}`))}
        {slotBox(special, true, 's')}
      </div>
      <div className="fp-muted" style={{ fontSize: 12 }}>
        {s.resources.normal} {s.normalLabel}s + 1 {s.specialLabel}
      </div>
      <div className="fp-label" style={{ marginTop: 12 }}>
        In line
      </div>
      <div className="fp-row" style={{ flexWrap: 'wrap', minHeight: 52, padding: '6px 6px 0 0' }}>
        {waiting.map((c) => (
          <Token key={c.id} s={s} c={c} />
        ))}
      </div>
      <div className="fp-label" style={{ marginTop: 8 }}>
        Turned away
      </div>
      <div className="fp-row" style={{ flexWrap: 'wrap', minHeight: 52, padding: '6px 6px 0 0' }}>
        {rejected.map((id) => tok(id, true))}
      </div>
      {last && !finished && (
        <div className="fp-display" aria-live="polite" style={{ textAlign: 'center', fontWeight: 700 }}>
          {last.delta >= 0 ? '+' : ''}
          {last.delta}
        </div>
      )}
      {!finished ? (
        <div className="fp-row" style={{ justifyContent: 'space-between', marginTop: 12 }}>
          <span className="fp-muted" style={{ fontSize: 14 }}>
            Tap to skip
          </span>
          <button
            className="fp-btn"
            aria-pressed={fast}
            onClick={(e) => {
              e.stopPropagation();
              setFast(!fast);
            }}
          >
            2×
          </button>
        </div>
      ) : (
        <div className="fp-card" style={{ marginTop: 12 }}>
          <div className="fp-display" style={{ fontSize: 14, lineHeight: 1.7 }}>
            <Line l={`Seated ${seated} ${s.claimantLabel}${seated === 1 ? '' : 's'}`} v={sim.breakdown.served} />
            {sim.steps
              .filter((d) => d.to === 'rejected')
              .map((d) => (
                <Line key={d.claimantId} l={`Turned away ${(byId.get(d.claimantId)?.traits ?? []).map((t) => traitOf(s, t)?.icon ?? '?').join('') || '🧳'}`} v={d.delta} />
              ))}
            {sim.lawsuit && <Line l="⚖ Lawsuit" v={sim.breakdown.lawsuit} />}
            <div style={{ fontWeight: 700, borderTop: '1px solid var(--rule)', marginTop: 4 }}>Score: {sim.score}</div>
          </div>
          {req.damage !== undefined && req.optimal !== undefined && (
            <div style={{ fontSize: 14, marginTop: 8 }}>
              The best possible score was {req.optimal}. This rule scored {sim.score}. Damage: {req.damage}.
            </div>
          )}
          <div className="fp-row" style={{ justifyContent: 'space-between', marginTop: 10 }}>
            <Stamp
              kind={req.damage !== undefined ? (req.damage > 0 ? 'LOOPHOLE' : 'RULE HELD') : sim.lawsuit ? 'LAWSUIT' : 'APPROVED'}
              large
            />
            {req.damage !== undefined && (
              <div className="fp-row">
                {req.damage > 0 && <Weasel size={40} />}
                <span className="fp-display" style={{ fontWeight: 700 }}>
                  Damage {req.damage}
                </span>
              </div>
            )}
          </div>
          <button
            className="fp-btn fp-primary"
            style={{ width: '100%', marginTop: 12 }}
            onClick={(e) => {
              e.stopPropagation();
              close();
            }}
          >
            Continue
          </button>
        </div>
      )}
    </div>
  );
};

export const Replay = ({ req, onClose }: { req: ReplayReq | null; onClose: () => void }) => (
  <BottomSheet open={!!req} onClose={onClose} title="Replay">
    {req && <Body key={req.key} req={req} close={onClose} />}
  </BottomSheet>
);
