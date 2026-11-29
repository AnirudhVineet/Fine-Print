import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { CUT_POSITION } from '../../shared/types';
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
import { LawView, CheatDots, nextKey, useAsync } from './ui';

export type Tutorial = { card: LawCard; onFinish: () => void; onSkip: () => void };

const coach = (slots: string[][]): string => {
  if (!slots[0]?.length) return `1/3 · Pick a tag for fake guest 🦦 1.`;
  if (slots.length < 3) return '2/3 · Add two more fake guests.';
  return '3/3 · Cheat!';
};

export const Breach = ({ tutorial }: { tutorial?: Tutorial }) => {
  const g = useGame();
  const s = g.scenario;
  const toast = useToast();
  const deck = useAsync(() => (tutorial ? Promise.resolve({ laws: [tutorial.card] }) : api.deck()), [!!tutorial]);
  const [idx, setIdx] = useState(0);
  const [slots, setSlots] = useState<string[][]>([[]]);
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
    const b: BreachT = { troublemakers: slots, position: CUT_POSITION };
    const bad = validateBreach(s, b);
    if (bad) return toast(bad);
    if (!tutorial && !signed && card.owner) return toast('Lock in your rule first.');
    const sim = simulate(s, card.law, buildQueue(s, b));
    setBusy(true);
    if (tutorial) {
      const dr = damage(s, card.law, b);
      const d = dr.damage;
      setBusy(false);
      setTutDmg(d);
      g.openReplay({ key: nextKey(), title: 'Fake guests cut in line', sim, damage: d, optimal: dr.optimal });
      return;
    }
    api.breach({ targetId: card.id, breach: b }).then(
      (r) => {
        setBusy(false);
        g.setMe((m) => (m ? { ...m, subpoenasLeft: r.subpoenasLeft } : m));
        g.setHunterPoints(r.hunterPoints);
        g.openReplay({
          key: nextKey(),
          title: card.owner ? `Cheat on u/${card.owner.username}'s rule` : "Cheat on The House's rule",
          sim,
          damage: r.damage,
          optimal: damage(s, card.law, b).optimal,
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

  const pick = (tag: string) => {
    setSlots((sl) => sl.map((tr, i) => (i === edit ? [tag] : tr)));
    setEdit(null);
  };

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
              <button className="fp-btn" style={{ padding: 0 }} aria-label="Previous rule" onClick={() => select(-1)}>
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
                {card.owner ? `u/${card.owner.username}` : 'The House'} · {card.breaches} cheat{card.breaches === 1 ? '' : 's'}
              </span>
            </div>
            {!tutorial && laws.length > 1 && (
              <button className="fp-btn" style={{ padding: 0 }} aria-label="Next rule" onClick={() => select(1)}>
                <ChevronRight />
              </button>
            )}
          </div>
          <div style={{ marginTop: 8 }}>
            <LawView s={s} law={card.law} />
          </div>
        </div>
        {!signed && !tutorial && <div className="fp-muted" style={{ fontSize: 14, marginTop: 8 }}>Lock in your rule to cheat players.</div>}

        <div className="fp-display" style={{ fontSize: 14, margin: '16px 0 6px' }}>
          Add fake guests. They cut to the front. Make the rule fail.
        </div>
        <div className="fp-label" style={{ marginBottom: 6 }}>
          Fake guests (up to {s.budget.slots})
        </div>
        <div className="fp-row" style={{ flexWrap: 'wrap' }}>
          {slots.map((tr, i) => (
            <button key={i} className={`fp-chip ${tr.length ? 'on' : ''}`} onClick={() => setEdit(i)} aria-label={`Fake guest ${i + 1}`}>
              🦦 {i + 1}: {tr[0] ? (s.traits.find((x) => x.id === tr[0])?.icon ?? '?') : 'pick a tag'}
            </button>
          ))}
          {slots.length < s.budget.slots && (
            <button
              className="fp-chip"
              aria-label="Add fake guest"
              onClick={() => {
                setSlots([...slots, []]);
                setEdit(slots.length);
              }}
            >
              <Plus size={16} />
            </button>
          )}
        </div>

        {result && (
          <div className="fp-card" style={{ marginTop: 16, textAlign: 'center' }} role="status">
            {result.result === 'overruled' ? (
              <>
                <Stamp kind="RULE HELD" large />
                <div className="fp-display" style={{ marginTop: 8 }}>Rule held. Cheat spent.</div>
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
                <div className="fp-muted" style={{ fontSize: 14 }}>The fake guest thanks you.</div>
              </>
            )}
          </div>
        )}
        {tutorial && tutDmg !== null && !g.replayOpen && (
          <div className="fp-card" style={{ marginTop: 16, textAlign: 'center' }} role="status">
            <Weasel size={56} grin={tutDmg > 0} />
            <div className="fp-display" style={{ fontWeight: 700, margin: '6px 0 10px' }}>
              {tutDmg > 0 ? "That's a loophole. Now write a rule nobody can break." : 'Rule held. Try again.'}
            </div>
            {tutDmg > 0 ? (
              <button className="fp-btn fp-primary" onClick={tutorial.onFinish}>
                Write my rule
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
          🦦 Cheat! {!tutorial && <CheatDots left={left} />}
        </button>
      </div>

      <BottomSheet open={edit !== null} onClose={() => setEdit(null)} title={`Fake guest ${(edit ?? 0) + 1}: pick one tag`}>
        <div className="fp-row" style={{ flexWrap: 'wrap' }}>
          {s.traits.map((t) => (
            <button key={t.id} className={`fp-chip ${slots[edit ?? 0]?.[0] === t.id ? 'on' : ''}`} aria-pressed={slots[edit ?? 0]?.[0] === t.id} onClick={() => pick(t.id)}>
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
