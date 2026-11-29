import { useEffect, useState } from 'react';
import { CircleHelp, Flame, Gavel } from 'lucide-react';
import { navigateTo } from '@devvit/web/client';
import { scenarioById } from '../../shared/scenarios';
import type { LawCard, MeSummary } from '../../shared/types';
import { api } from '../kit/api';
import { useCountdown } from '../kit/hooks';
import { Skeleton } from '../kit/Skeleton';
import { ToastProvider, useToast } from '../kit/Toast';
import { Cheat } from './Cheat';
import { Court } from './Court';
import { GameCtx, type DraftClause, type Game, type ReplayReq, type SeatState, type Tab } from './ctx';
import { Note } from './Note';
import { HowTo } from './Help';
import { Replay } from './Replay';
import { Seat } from './Seat';
import { lsGet, lsSet, useAsync } from './ui';
import { SUBPOENAS_PER_DAY, type CaseResponse, type Fallback, type Scenario } from '../../shared/types';

const seatKey = (day: number) => `fp:seat:${day}`;
const loadSeat = (day: number): SeatState => {
  try {
    const v = JSON.parse(lsGet(seatKey(day)) ?? 'null') as Partial<SeatState> | null;
    if (v && v.done) return { done: true, best: typeof v.best === 'number' ? v.best : null };
  } catch {
    /* ignore */
  }
  return { done: false, best: null };
};

const Stepper = ({ value, onChange, done }: { value: Tab; onChange: (t: Tab) => void; done: Record<Tab, boolean> }) => {
  const steps: { id: Tab; label: string; n: number | null }[] = [
    { id: 'seat', label: 'Seat', n: 1 },
    { id: 'note', label: 'Note', n: 2 },
    { id: 'cheat', label: 'Cheat', n: 3 },
    { id: 'court', label: 'Results', n: null },
  ];
  return (
    <div className="fp-tabs" role="tablist">
      {steps.map((st) => (
        <button
          key={st.id}
          role="tab"
          aria-selected={st.id === value}
          aria-label={`${st.n ? `Step ${st.n}: ` : ''}${st.label}${done[st.id] ? ', done' : ''}`}
          className="fp-tab"
          onClick={() => onChange(st.id)}
        >
          {st.n === null ? <Gavel size={18} /> : <span className="fp-display" style={{ fontSize: 16, lineHeight: '18px', color: done[st.id] ? 'var(--ok-green)' : undefined }}>{done[st.id] ? '✓' : st.n}</span>}
          {st.label}
        </button>
      ))}
    </div>
  );
};

const Header = ({ caseData, scenario, streak }: { caseData: CaseResponse; scenario: Scenario; streak: number }) => {
  const c = useCountdown(caseData.msToRollover);
  const [help, setHelp] = useState(false);
  return (
    <header className="fp-row" style={{ height: 44, padding: '0 12px', justifyContent: 'space-between', flex: 'none' }}>
      <div style={{ minWidth: 0 }}>
        <div className="fp-label" style={{ lineHeight: 1 }}>
          Case Nº {caseData.caseNo}
          {!caseData.isToday && ' · closed'}
        </div>
        <div className="fp-display" style={{ fontWeight: 700, fontSize: 16, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {scenario.title}
        </div>
      </div>
      <div className="fp-row" style={{ fontSize: 14 }}>
        {caseData.isToday && <span className="fp-display" aria-label="Time to rollover">◷ {c.text}</span>}
        <span aria-label={`Streak ${streak}`} className="fp-row" style={{ gap: 2, color: 'var(--gold)' }}>
          <Flame size={16} />
          {streak}
        </span>
        <button className="fp-btn" style={{ padding: 0, minWidth: 44 }} aria-label="How to play" onClick={() => setHelp(true)}>
          <CircleHelp size={22} />
        </button>
      </div>
      <HowTo open={help} onClose={() => setHelp(false)} />
    </header>
  );
};

/** Today's twist — the daily headline. Shown under the header on every step. */
const TwistStrip = ({ scenario }: { scenario: Scenario }) =>
  scenario.twist ? (
    <div
      role="note"
      className="fp-row"
      style={{
        flex: 'none',
        margin: '0 12px 6px',
        padding: '6px 10px',
        gap: 8,
        borderRadius: 10,
        border: '1px dashed var(--gold)',
        background: 'var(--paper-2)',
        fontSize: 14,
      }}
    >
      <span aria-hidden style={{ fontSize: 18 }}>{scenario.twist.icon}</span>
      <span>
        <b>Tonight: {scenario.twist.title}.</b> {scenario.twist.blurb}
      </span>
    </div>
  ) : null;

const Loaded = ({ caseData, scenario }: { caseData: CaseResponse; scenario: Scenario }) => {
  const toast = useToast();
  const readOnly = !caseData.isToday;
  const [me, setMe] = useState<MeSummary | null>(caseData.me);
  const [myLaw, setMyLaw] = useState<LawCard | null>(caseData.myLaw);
  const [streak, setStreak] = useState(caseData.me?.streak ?? 0);
  const [hunterPoints, setHunterPoints] = useState(caseData.hunterPoints);
  const [clauses, setClauses] = useState<DraftClause[]>(
    () => caseData.myLaw?.law.clauses.map((c) => ({ if: c.if, then: c.then })) ?? [],
  );
  const [fallback, setFallback] = useState<Fallback>(caseData.myLaw?.law.fallback ?? 'arrival');
  const [seat, setSeatState] = useState<SeatState>(() => loadSeat(caseData.day));
  const setSeat = (v: SeatState) => {
    setSeatState(v);
    lsSet(seatKey(caseData.day), JSON.stringify(v));
  };
  const [tab, setTab] = useState<Tab>(() =>
    readOnly ? 'court' : !seat.done ? 'seat' : !caseData.myLaw ? 'note' : (caseData.me?.subpoenasLeft ?? 0) >= SUBPOENAS_PER_DAY ? 'cheat' : 'court',
  );
  const [replay, setReplay] = useState<ReplayReq | null>(null);
  const stepDone: Record<Tab, boolean> = {
    seat: seat.done,
    note: !!myLaw,
    cheat: !!me && me.subpoenasLeft < SUBPOENAS_PER_DAY,
    court: false,
  };

  const closeReplay = () => {
    const r = replay;
    setReplay(null);
    r?.onDone?.();
  };
  const g: Game = {
    scenario,
    caseData,
    me,
    setMe,
    myLaw,
    setMyLaw,
    streak,
    setStreak,
    clauses,
    setClauses,
    fallback,
    setFallback,
    openReplay: setReplay,
    go: setTab,
    seat,
    setSeat,
    hunterPoints,
    setHunterPoints,
    readOnly,
    replayOpen: !!replay,
  };

  const goToday = () => {
    try {
      if (caseData.todayPostUrl) navigateTo(caseData.todayPostUrl);
    } catch {
      toast('Could not open today’s case.');
    }
  };

  return (
    <GameCtx.Provider value={g}>
      <Header caseData={caseData} scenario={scenario} streak={streak} />
      <TwistStrip scenario={scenario} />
      {readOnly && (
        <div style={{ padding: '0 12px 8px', flex: 'none' }}>
          <button className="fp-btn" style={{ width: '100%' }} onClick={goToday}>
            Go to today&apos;s case →
          </button>
        </div>
      )}
      <main style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {readOnly ? <Court /> : tab === 'seat' ? <Seat /> : tab === 'note' ? <Note /> : tab === 'cheat' ? <Cheat /> : <Court />}
      </main>
      {!readOnly && <Stepper value={tab} onChange={setTab} done={stepDone} />}
      {readOnly && <div style={{ height: 'env(safe-area-inset-bottom)' }} />}
      <Replay req={replay} onClose={closeReplay} />
    </GameCtx.Provider>
  );
};

const Boot = () => {
  const toast = useToast();
  const boot = useAsync(() => api.case(), []);
  useEffect(() => {
    if (boot.err) toast('Lost the paperwork. Retry?', { label: 'Retry', run: boot.retry });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boot.err]);
  const scenario = boot.data ? scenarioById(boot.data.scenarioId) : undefined;
  if (boot.data && scenario) return <Loaded caseData={boot.data} scenario={scenario} />;
  return (
    <div style={{ padding: 12, display: 'grid', gap: 12 }}>
      <Skeleton h={44} />
      <Skeleton h={64} />
      <Skeleton h={160} />
      <Skeleton h={56} />
      {boot.err && (
        <button className="fp-btn" onClick={boot.retry}>
          Retry
        </button>
      )}
    </div>
  );
};

export const App = () => (
  <ToastProvider>
    <div
      style={{
        height: '100dvh',
        maxWidth: 480,
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        paddingTop: 'var(--top-reserve)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        background: 'var(--desk)',
        overflow: 'hidden',
      }}
    >
      <Boot />
    </div>
  </ToastProvider>
);
