import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, EllipsisVertical, FileText, Lock, Play, Plus, Scale, Trash2, X } from 'lucide-react';
import type { Action, Clause, Law } from '../../shared/types';
import { api } from '../kit/api';
import { BottomSheet } from '../kit/BottomSheet';
import { HoldButton } from '../kit/HoldButton';
import { Stamp } from '../kit/Stamp';
import { useToast } from '../kit/Toast';
import { buildQueue, legalese, lawYield, simulate, validateLaw } from './engine';
import { useGame, type DraftClause } from './ctx';
import { ACTIONS, ACTION_LABEL, Token, LawView, nextKey, traitOf, useCountUp } from './ui';

type Sheet =
  | { k: 'trait'; i: number }
  | { k: 'action'; i: number }
  | { k: 'menu'; i: number }
  | { k: 'info' }
  | { k: 'fallback' }
  | null;

export const Draft = () => {
  const g = useGame();
  const s = g.scenario;
  const toast = useToast();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [flip, setFlip] = useState(false);
  const locked = g.readOnly || !!g.myLaw;
  const { clauses, fallback } = g;

  const law: Law = useMemo(
    () => ({
      clauses: clauses.flatMap((c): Clause[] => (c.if ? [{ if: c.if, then: c.then }] : [])),
      fallback,
    }),
    [clauses, fallback],
  );
  const shown: Law = g.myLaw ? g.myLaw.law : law;
  const sim = useMemo(() => simulate(s, shown, buildQueue(s)), [s, shown]);
  const yld = useCountUp(lawYield(s, shown));
  const inkLeft = s.ink - clauses.length;
  const problem = validateLaw(s, law);
  const incomplete = clauses.some((c) => !c.if);

  const patch = (i: number, p: Partial<DraftClause>) =>
    g.setClauses((cs) => cs.map((c, j) => (j === i ? { ...c, ...p } : c)));
  const add = (then: Action) => {
    if (inkLeft <= 0) return toast('Out of ink — remove a clause.');
    g.setClauses((cs) => [...cs, { if: null, then }]);
    setSheet({ k: 'trait', i: clauses.length });
  };
  const move = (i: number, d: number) =>
    g.setClauses((cs) => {
      const j = i + d;
      const next = [...cs];
      const a = next[i];
      const b = next[j];
      if (!a || !b) return cs;
      next[i] = b;
      next[j] = a;
      return next;
    });

  const sign = () => {
    if (!g.me) return toast('Log in to sign.');
    api.sign({ law }).then(
      (r) => {
        g.setMyLaw(r.myLaw);
        g.setStreak(r.streak);
        g.setMe((m) => (m ? { ...m, signed: true } : m));
      },
      () => toast('Lost the paperwork. Retry?', { label: 'Retry', run: sign }),
    );
  };

  const ActionName = (a: Action) => ACTION_LABEL[a];
  const sheetClause = sheet && 'i' in sheet ? clauses[sheet.i] : undefined;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {/* sticky meter */}
      <div className="fp-card fp-row" style={{ justifyContent: 'space-between', borderRadius: 0, flex: 'none' }}>
        <div>
          <div className="fp-label">Yield</div>
          <div className="fp-display" style={{ fontSize: 24, fontWeight: 700, lineHeight: 1 }}>
            {yld}
          </div>
        </div>
        <button
          className="fp-btn"
          style={{
            borderColor: sim.lawsuit ? 'var(--stamp-red)' : 'var(--ok-green)',
            color: sim.lawsuit ? 'var(--stamp-red)' : 'var(--ok-green)',
          }}
          onClick={() => setSheet({ k: 'info' })}
          aria-label={sim.lawsuit ? 'Mandate broken: lawsuit' : 'Mandate met'}
        >
          <Scale size={18} />
          {sim.lawsuit ? <X size={16} /> : <Check size={16} />}
          <span style={{ fontSize: 14 }}>{sim.lawsuit ? 'Lawsuit' : 'Mandate met'}</span>
        </button>
        <div aria-label={`Ink: ${inkLeft} of ${s.ink} left`} style={{ textAlign: 'right' }}>
          <div className="fp-label">Ink</div>
          <div style={{ letterSpacing: 2, fontSize: 18 }}>
            {Array.from({ length: s.ink }, (_, i) => (i < inkLeft ? '▮' : '▯')).join('')}
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '12px 12px 8px' }}>
        <div className="fp-label">Tonight (tap for info)</div>
        <div className="fp-row" style={{ flexWrap: 'wrap', padding: '6px 0 12px' }}>
          {s.baseQueue.map((c) => (
            <Token key={c.id} s={s} c={c} onClick={() => setSheet({ k: 'info' })} />
          ))}
        </div>

        <button
          className="fp-btn"
          style={{ width: '100%', justifyContent: 'space-between' }}
          onClick={() => setFlip(!flip)}
          aria-pressed={flip}
        >
          <span className="fp-display">§ {flip ? 'Legalese' : 'Your law'}</span>
          <FileText size={18} />
        </button>

        {g.myLaw && (
          <div style={{ textAlign: 'center', margin: '16px 0 4px' }}>
            <Stamp kind="SIGNED" large />
            <div className="fp-display" style={{ marginTop: 10 }}>
              Ironclad: ??? — revealed at verdict.
            </div>
          </div>
        )}

        {flip ? (
          <div className="fp-card fp-display" style={{ marginTop: 8, fontSize: 14, lineHeight: 1.6 }}>
            {legalese(s, shown).map((l, i) => (
              <p key={i} style={{ margin: '0 0 8px' }}>
                {l}
              </p>
            ))}
          </div>
        ) : locked ? (
          <div className="fp-card" style={{ marginTop: 8 }}>
            <LawView s={s} law={shown} />
          </div>
        ) : (
          <div style={{ marginTop: 8, display: 'grid', gap: 8 }}>
            {Array.from({ length: s.ink }, (_, i) => {
              const c = clauses[i];
              if (!c)
                return (
                  <div
                    key={i}
                    className="fp-muted"
                    style={{ border: '2px dashed var(--rule)', borderRadius: 10, padding: 12, fontSize: 14 }}
                  >
                    §{i + 1} (empty slot)
                  </div>
                );
              const t = c.if ? traitOf(s, c.if) : undefined;
              return (
                <div key={i} className="fp-card fp-row" style={{ alignItems: 'flex-start' }}>
                  <span className="fp-display" style={{ fontWeight: 700, paddingTop: 10 }}>
                    §{i + 1}
                  </span>
                  <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                    <span className="fp-muted">If</span>
                    <button className={`fp-chip ${t ? 'on' : ''}`} onClick={() => setSheet({ k: 'trait', i })}>
                      {t ? `${t.icon} ${t.label}` : 'Pick trait'}
                    </button>
                    <span className="fp-muted">→</span>
                    <button className="fp-chip on" onClick={() => setSheet({ k: 'action', i })}>
                      {ActionName(c.then)}
                    </button>
                  </div>
                  <button className="fp-btn" style={{ padding: 0 }} aria-label={`Clause ${i + 1} options`} onClick={() => setSheet({ k: 'menu', i })}>
                    <EllipsisVertical size={18} />
                  </button>
                </div>
              );
            })}
            <div className="fp-row">
              <span className="fp-muted">Otherwise:</span>
              <button className="fp-chip on" onClick={() => setSheet({ k: 'fallback' })}>
                {fallback === 'arrival' ? 'by arrival' : 'newest first'}
              </button>
            </div>
          </div>
        )}

        <button
          className="fp-btn"
          style={{ width: '100%', marginTop: 12 }}
          onClick={() => g.openReplay({ key: nextKey(), title: 'Tonight, as drafted', sim })}
        >
          <Play size={18} /> Run tonight
        </button>
      </div>

      {/* bottom dock */}
      {!locked && (
        <div style={{ flex: 'none', padding: '8px 12px', borderTop: '1px solid var(--rule)', background: 'var(--paper-2)' }}>
          <div className="fp-label" style={{ marginBottom: 4 }}>
            Tray
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 8, opacity: inkLeft <= 0 ? 0.45 : 1 }}>
            {ACTIONS.map((a) => (
              <button key={a} className="fp-btn" style={{ minHeight: 44, fontSize: 14 }} onClick={() => add(a)}>
                <Plus size={16} /> {ACTION_LABEL[a]}
              </button>
            ))}
          </div>
          <div style={{ marginTop: 8 }}>
            <HoldButton
              label={problem || incomplete ? (problem ?? 'Pick every trait.') : 'Hold to sign'}
              ariaLabel="Hold to sign your law"
              disabled={!!problem || incomplete}
              onComplete={sign}
            />
          </div>
        </div>
      )}
      {locked && !g.readOnly && (
        <div style={{ flex: 'none', padding: '8px 12px', borderTop: '1px solid var(--rule)' }}>
          <button className="fp-btn fp-primary" style={{ width: '100%', minHeight: 56 }} onClick={() => g.go('breach')}>
            <Lock size={16} /> Go breach
          </button>
        </div>
      )}

      <BottomSheet open={sheet?.k === 'trait'} onClose={() => setSheet(null)} title="Pick a trait">
        <div style={{ display: 'grid', gap: 8 }}>
          {s.traits.map((t) => (
            <button
              key={t.id}
              className={`fp-btn ${sheetClause?.if === t.id ? 'fp-primary' : ''}`}
              style={{ justifyContent: 'flex-start', textAlign: 'left' }}
              onClick={() => {
                if (sheet && 'i' in sheet) patch(sheet.i, { if: t.id });
                setSheet(null);
              }}
            >
              <span style={{ fontSize: 22 }}>{t.icon}</span>
              <span>
                {t.label}
                <span style={{ display: 'block', fontSize: 12, fontWeight: 400, opacity: 0.8 }}>{t.blurb}</span>
              </span>
            </button>
          ))}
        </div>
      </BottomSheet>
      <BottomSheet open={sheet?.k === 'action'} onClose={() => setSheet(null)} title="Then they…">
        <div style={{ display: 'grid', gap: 8 }}>
          {ACTIONS.map((a) => (
            <button
              key={a}
              className={`fp-btn ${sheetClause?.then === a ? 'fp-primary' : ''}`}
              onClick={() => {
                if (sheet && 'i' in sheet) patch(sheet.i, { then: a });
                setSheet(null);
              }}
            >
              {ACTION_LABEL[a]}
            </button>
          ))}
        </div>
      </BottomSheet>
      <BottomSheet open={sheet?.k === 'menu'} onClose={() => setSheet(null)} title="Clause">
        <div style={{ display: 'grid', gap: 8 }}>
          <button className="fp-btn" disabled={!sheet || !('i' in sheet) || sheet.i === 0} onClick={() => { if (sheet && 'i' in sheet) move(sheet.i, -1); setSheet(null); }}>
            <ArrowUp size={18} /> Move up
          </button>
          <button className="fp-btn" disabled={!sheet || !('i' in sheet) || sheet.i >= clauses.length - 1} onClick={() => { if (sheet && 'i' in sheet) move(sheet.i, 1); setSheet(null); }}>
            <ArrowDown size={18} /> Move down
          </button>
          <button className="fp-btn fp-danger" onClick={() => { if (sheet && 'i' in sheet) g.setClauses((cs) => cs.filter((_, j) => j !== sheet.i)); setSheet(null); }}>
            <Trash2 size={18} /> Remove
          </button>
        </div>
      </BottomSheet>
      <BottomSheet open={sheet?.k === 'fallback'} onClose={() => setSheet(null)} title="Otherwise">
        <div style={{ display: 'grid', gap: 8 }}>
          {(['arrival', 'reverseArrival'] as const).map((f) => (
            <button key={f} className={`fp-btn ${fallback === f ? 'fp-primary' : ''}`} onClick={() => { g.setFallback(f); setSheet(null); }}>
              {f === 'arrival' ? 'By arrival' : 'Newest first'}
            </button>
          ))}
        </div>
      </BottomSheet>
      <BottomSheet open={sheet?.k === 'info'} onClose={() => setSheet(null)} title="Traits and mandate">
        <div style={{ display: 'grid', gap: 8 }}>
          {s.traits.map((t, i) => (
            <div key={t.id} className="fp-row">
              <span style={{ fontSize: 22 }}>{t.icon}</span>
              <span>
                <b>{t.label}</b>
                {i === 0 && ' ⚖ mandate'}
                <span className="fp-muted" style={{ display: 'block', fontSize: 14 }}>
                  {t.blurb}
                </span>
              </span>
            </div>
          ))}
          <div className="fp-muted" style={{ fontSize: 14 }}>
            Mandate: the {s.specialLabel} must go to {traitOf(s, s.mandate.specialTo)?.label}. Else lawsuit −{s.mandate.penalty}.
          </div>
        </div>
      </BottomSheet>
    </div>
  );
};
