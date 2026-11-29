import { useEffect, useState } from 'react';
import { CircleHelp, Flame, Gavel, PenLine, Swords } from 'lucide-react';
import { navigateTo } from '@devvit/web/client';
import { scenarioById } from '../../shared/scenarios';
import type { LawCard, MeSummary } from '../../shared/types';
import { api } from '../kit/api';
import { useCountdown } from '../kit/hooks';
import { Skeleton } from '../kit/Skeleton';
import { Tabs, type TabDef } from '../kit/Tabs';
import { ToastProvider, useToast } from '../kit/Toast';
import { Breach } from './Breach';
import { Court } from './Court';
import { GameCtx, type DraftClause, type Game, type ReplayReq, type Tab } from './ctx';
import { Draft } from './Draft';
import { HowTo } from './Help';
import { Onboarding } from './Onboarding';
import { Replay } from './Replay';
import { useAsync } from './ui';
import type { CaseResponse, Fallback, Scenario } from '../../shared/types';

const TABS: TabDef<Tab>[] = [
  { id: 'draft', label: 'Write', icon: <PenLine size={20} /> },
  { id: 'breach', label: 'Cheat', icon: <Swords size={20} /> },
  { id: 'court', label: 'Results', icon: <Gavel size={20} /> },
];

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
  const [tab, setTab] = useState<Tab>(readOnly ? 'court' : 'draft');
  const [replay, setReplay] = useState<ReplayReq | null>(null);
  const [onboarding, setOnboarding] = useState(!readOnly && me !== null && !me.onboarded);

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
      {readOnly && (
        <div style={{ padding: '0 12px 8px', flex: 'none' }}>
          <button className="fp-btn" style={{ width: '100%' }} onClick={goToday}>
            Go to today&apos;s case →
          </button>
        </div>
      )}
      <main style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {onboarding ? (
          <Onboarding
            onDone={() => {
              setOnboarding(false);
              setTab('draft');
              setMe((m) => (m ? { ...m, onboarded: true } : m));
            }}
          />
        ) : tab === 'draft' && !readOnly ? (
          <Draft />
        ) : tab === 'breach' && !readOnly ? (
          <Breach />
        ) : (
          <Court />
        )}
      </main>
      {!onboarding && !readOnly && <Tabs tabs={TABS} value={tab} onChange={setTab} />}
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
