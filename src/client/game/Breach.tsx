import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { Breach as BreachT, BreachResponse, LawCard } from '../../shared/types';
import { api } from '../kit/api';
import { BottomSheet } from '../kit/BottomSheet';
import { Skeleton } from '../kit/Skeleton';
import { Stamp } from '../kit/Stamp';
import { useToast } from '../kit/Toast';
import { Weasel } from './art';
import { DayEnd } from './DayEnd';
import { useGame } from './ctx';
import { buildQueue, damage, simulate, validateBreach } from './engine';
import { Naming } from './Naming';
import { LawView, SubpoenaDots, nextKey, useAsync } from './ui';

export type Tutorial = { card: LawCard; onFinish: () => void; onSkip: () => void };

const coach = (slots: string[][]): string => {
  if (!slots[0]?.length) return '1/3 · Give a guest 💰 Pays Double.';
  if (slots.length < 3) return '2/3 · Add two more.';
  return '3/3 · Unleash.';
};

export const Breach = ({ tutorial }: { tutorial?: Tutorial }) => {
  const g = useGame();
  const s = g.scenario;
  const toast = useToast();
  const deck = useAsync(() => (tutorial ? Promise.resolve({ laws: [tutorial.card] }) : api.deck()), [!!tutorial]);
  const [idx, setIdx] = useState(0);
  const [slots, setSlots] = useState<string[][]>([[]]);
  const [pos, setPos] = useState(0);
  const [edit, setEdit] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<BreachResponse | null>(null);
  const [tutDmg, setTutDmg] = useState<number | null>(null);
  const [naming, setNaming] = useState(false);

  const signed = !!g.myLaw;
  const all = deck.data?.laws ?? [];
  const laws = signed || tutorial ? all : all.filter((l) => !l.owner);
  const card = laws[idx % Math.max(laws.length, 1)];
  const left = g.me?.subpoenasLeft ?? 0;
  const ready = slots.every((t) => t.length > 0);
  const n = s.baseQueue.length;

  if (deck.err)
    return (
      <div style={{ padding: 16 }} className="fp-card">
        <p className="fp-display">Lost the paperwork.</p>
        <button className="fp-btn" onClick={deck.retry}>
          Retry
        </button>
      </div>
    );
  if (!deck.data || !card)
    return (
      <div style={{ padding: 12, display: 'grid', gap: 12 }}>
        <Skeleton h={120} />
        <Skeleton h={60} />
        <Skeleton h={56} />
      </div>
    );
  if (!tutorial && signed && left <= 0 && !result) return <div style={{ padding: 12 }}><DayEnd /></div>;

  const select = (d: number) => {
    setIdx((i) => (i + d + laws.length) % laws.length);
    setResult(null);
  };

  const unleash = () => {
    const b: BreachT = { troublemakers: slots, position: pos };
    const bad = validateBreach(s, b);
    if (bad) return toast(bad);
    if (!tutorial && !signed && card.owner) return toast('Sign first.');
    const sim = simulate(s, card.law, buildQueue(s, b));
    setBusy(true);
    if (tutorial) {
      const d = damage(s, card.law, b).damage;
      setBusy(false);
      setTutDmg(d);
      g.openReplay({ key: nextKey(), title: 'The weasels move in', sim, damage: d });
      return;
    }
    api.breach({ targetId: card.id, breach: b }).then(
      (r) => {
        setBusy(false);
        g.setMe((m) => (m ? { ...m, subpoenasLeft: r.subpoenasLeft } : m));
        g.setHunterPoints(r.hunterPoints);
        g.openReplay({
          key: nextKey(),
          title: card.owner ? `Breach of u/${card.owner.username}` : 'Breach of The House',
          sim,
          damage: r.damage,
          onDone: () => {
            setResult(r);
            if (r.result === 'loophole') setNaming(true);
          },
        });
      },
      () => {
        setBusy(false);
        toast('Lost the paperwork. Retry?', { label: 'Retry', run: unleash });
      },
    );
  };

  const editing = edit !== null ? slots[edit] : undefined;
  const toggle = (t: string) =>
    setSlots((sl) =>
      sl.map((tr, i) => {
        if (i !== edit) return tr;
        if (tr.includes(t)) return tr.filter((x) => x !== t);
        return tr.length >= s.budget.traitsPer ? tr : [...tr, t];
      }),
    );

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <div style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: 12 }}>
        {tutorial && (
          <div className="fp-card fp-row" style={{ justifyContent: 'space-between', marginBottom: 12, borderColor: 'var(--gold)' }} role="status">
            <span className="fp-display" style={{ fontWeight: 700 }}>
              {coach(slots)}
            </span>
            <button className="fp-btn" onClick={tutorial.onSkip}>
              Skip
            </button>
          </div>
        )}
        <div className="fp-card">
          <div className="fp-row" style={{ justifyContent: 'space-between' }}>
            {!tutorial && laws.length > 1 && (
              <button className="fp-btn" style={{ padding: 0 }} aria-label="Previous law" onClick={() => select(-1)}>
                <ChevronLeft />
              </button>
            )}
            <div className="fp-row" style={{ flex: 1, justifyContent: 'center', minWidth: 0 }}>
              {card.owner?.snoovatar ? (
                <img src={card.owner.snoovatar} alt="" width={36} height={36} style={{ borderRadius: '50%' }} />
              ) : (
                <span aria-hidden style={{ fontSize: 28 }}>
                  {card.owner ? '🧑' : '🏛'}
                </span>
              )}
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {card.owner ? `u/${card.owner.username}` : 'The House'} · {card.breaches} breach{card.breaches === 1 ? '' : 'es'}
              </span>
            </div>
            {!tutorial && laws.length > 1 && (
              <button className="fp-btn" style={{ padding: 0 }} aria-label="Next law" onClick={() => select(1)}>
                <ChevronRight />
              </button>
            )}
          </div>
          <div style={{ marginTop: 8 }}>
            <LawView s={s} law={card.law} />
          </div>
        </div>
        {!signed && !tutorial && <div className="fp-muted" style={{ fontSize: 14, marginTop: 8 }}>Sign a law to breach players.</div>}

        <div className="fp-label" style={{ margin: '16px 0 6px' }}>
          Your troublemakers ({s.budget.slots} max)
        </div>
        <div className="fp-row" style={{ flexWrap: 'wrap' }}>
          {slots.map((tr, i) => (
            <button key={i} className={`fp-chip ${tr.length ? 'on' : ''}`} onClick={() => setEdit(i)} aria-label={`Troublemaker ${i + 1}`}>
              🦦 {i + 1}: {tr.length ? tr.map((t) => s.traits.find((x) => x.id === t)?.icon ?? '?').join(' ') : 'empty'}
            </button>
          ))}
          {slots.length < s.budget.slots && (
            <button
              className="fp-chip"
              aria-label="Add troublemaker"
              onClick={() => {
                setSlots([...slots, []]);
                setEdit(slots.length);
              }}
            >
              <Plus size={16} />
            </button>
          )}
        </div>

        <div className="fp-row" style={{ marginTop: 16, justifyContent: 'space-between' }}>
          <span className="fp-muted">Insert at</span>
          <button className="fp-btn" style={{ padding: 0 }} aria-label="Earlier" onClick={() => setPos((p) => Math.max(0, p - 1))} disabled={pos === 0}>
            <ChevronLeft />
          </button>
          <span style={{ flex: 1, textAlign: 'center', fontSize: 14 }}>
            {pos === n ? `after ${s.claimantLabel} ${n}` : `before ${s.claimantLabel} ${pos + 1}`}
          </span>
          <button className="fp-btn" style={{ padding: 0 }} aria-label="Later" onClick={() => setPos((p) => Math.min(n, p + 1))} disabled={pos === n}>
            <ChevronRight />
          </button>
        </div>

        {result && (
          <div className="fp-card" style={{ marginTop: 16, textAlign: 'center' }} role="status">
            {result.result === 'overruled' ? (
              <>
                <Stamp kind="OVERRULED" large />
                <div className="fp-display" style={{ marginTop: 8 }}>Motion denied. Subpoena spent.</div>
              </>
            ) : result.result === 'known' ? (
              <div className="fp-display">
                Known loophole: {result.precedent?.name ?? 'Unnamed'} (first found by u/{result.precedent?.finder}).
              </div>
            ) : (
              <>
                <Weasel size={48} />
                <div className="fp-display" style={{ fontSize: 20, fontWeight: 700 }}>
                  Loophole! +{result.pointsGained}
                </div>
                <div className="fp-muted" style={{ fontSize: 14 }}>The weasel thanks you.</div>
              </>
            )}
          </div>
        )}
        {tutorial && tutDmg !== null && !g.replayOpen && (
          <div className="fp-card" style={{ marginTop: 16, textAlign: 'center' }} role="status">
            <Weasel size={56} grin={tutDmg > 0} />
            <div className="fp-display" style={{ fontWeight: 700, margin: '6px 0 10px' }}>
              {tutDmg > 0 ? "That's a loophole. Now write a law nobody can break." : 'Motion denied. Try again.'}
            </div>
            {tutDmg > 0 ? (
              <button className="fp-btn fp-primary" onClick={tutorial.onFinish}>
                Draft my law
              </button>
            ) : (
              <button className="fp-btn" onClick={() => setTutDmg(null)}>
                Try again
              </button>
            )}
          </div>
        )}
      </div>

      <div style={{ flex: 'none', padding: 12, borderTop: '1px solid var(--rule)', background: 'var(--paper-2)' }}>
        <button className="fp-btn fp-primary" style={{ width: '100%', minHeight: 56, fontSize: 18 }} disabled={!ready || busy || (!tutorial && left <= 0)} onClick={unleash}>
          🦦 Unleash {!tutorial && <SubpoenaDots left={left} />}
        </button>
      </div>

      <BottomSheet open={edit !== null} onClose={() => setEdit(null)} title={`Troublemaker ${(edit ?? 0) + 1} (max ${s.budget.traitsPer})`}>
        <div className="fp-row" style={{ flexWrap: 'wrap' }}>
          {s.traits.map((t) => (
            <button key={t.id} className={`fp-chip ${editing?.includes(t.id) ? 'on' : ''}`} aria-pressed={!!editing?.includes(t.id)} onClick={() => toggle(t.id)}>
              {t.icon} {t.label}
            </button>
          ))}
        </div>
        <div className="fp-row" style={{ marginTop: 16 }}>
          {slots.length > 1 && (
            <button
              className="fp-btn fp-danger"
              onClick={() => {
                setSlots((sl) => sl.filter((_, i) => i !== edit));
                setEdit(null);
              }}
            >
              Remove
            </button>
          )}
          <button className="fp-btn fp-primary" style={{ flex: 1 }} onClick={() => setEdit(null)}>
            Done
          </button>
        </div>
      </BottomSheet>
      <Naming
        open={naming}
        signature={result?.signature ?? null}
        onClose={() => setNaming(false)}
      />
    </div>
  );
};
