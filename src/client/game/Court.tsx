import { useState } from 'react';
import { Gavel, Lock } from 'lucide-react';
import type { Law } from '../../shared/types';
import { api } from '../kit/api';
import { BottomSheet } from '../kit/BottomSheet';
import { Skeleton } from '../kit/Skeleton';
import { Stamp } from '../kit/Stamp';
import { useToast } from '../kit/Toast';
import { useGame } from './ctx';
import { damage } from './engine';
import { LawView, Section, nextKey, useAsync } from './ui';

export const Court = () => {
  const g = useGame();
  const s = g.scenario;
  const toast = useToast();
  const court = useAsync(() => api.court(g.readOnly ? g.caseData.day : undefined), [g.caseData.day]);
  const [viewLaw, setViewLaw] = useState<{ name: string; law: Law } | null>(null);
  const c = court.data;

  if (court.err)
    return (
      <div style={{ padding: 12 }}>
        <div className="fp-card">
          <p className="fp-display">Lost the paperwork.</p>
          <button className="fp-btn" onClick={court.retry}>
            Retry
          </button>
        </div>
      </div>
    );
  if (!c)
    return (
      <div style={{ padding: 12, display: 'grid', gap: 12 }}>
        <Skeleton h={90} />
        <Skeleton h={140} />
        <Skeleton h={100} />
      </div>
    );

  const replay = (law: Law, breach: Parameters<typeof damage>[2], title: string) => {
    const d = damage(s, law, breach);
    g.openReplay({ key: nextKey(), title, sim: d.sim, damage: d.damage, optimal: d.optimal });
  };
  const v = c.verdict;

  return (
    <div style={{ height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', padding: '4px 12px 16px' }}>
      {c.closed && v && (
        <Section title="Final results">
          <div className="fp-card" style={{ textAlign: 'center' }}>
            <Stamp kind="CASE CLOSED" />
            <div className="fp-display" style={{ fontSize: 28, fontWeight: 700, margin: '8px 0 0' }}>
              {v.myFinal ?? '—'}
            </div>
            <div className="fp-muted" style={{ fontSize: 12 }}>Cheat-proof score</div>
            <div className="fp-muted" style={{ fontSize: 14 }}>
              {v.myRank ? `Rank #${v.myRank} of ${v.total}` : `${v.total} rules filed`}
            </div>
            {v.worstAgainstMe && c.myLaw && (
              <button
                className="fp-btn"
                style={{ marginTop: 10 }}
                onClick={() => v.worstAgainstMe && c.myLaw && replay(c.myLaw.law, v.worstAgainstMe, 'How they would have cheated you')}
              >
                See how they&apos;d have cheated you
              </button>
            )}
          </div>
          <div className="fp-label" style={{ margin: '12px 0 6px' }}>
            Best rules
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            {v.makers.map((m) => (
              <button key={m.rank} className="fp-btn" style={{ justifyContent: 'space-between' }} onClick={() => setViewLaw({ name: `u/${m.username}`, law: m.law })}>
                <span>
                  #{m.rank} u/{m.username}
                </span>
                <span className="fp-display">{m.score}</span>
              </button>
            ))}
          </div>
        </Section>
      )}

      {!c.closed && (
        <Section title="Your rule">
          {c.myLaw ? (
            <div className="fp-card">
              <div className="fp-row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                <b>Score {c.myLaw.yield}</b>
                <span className="fp-muted">
                  <Lock size={14} style={{ display: 'inline' }} /> Cheat-proof score: revealed tomorrow
                </span>
              </div>
              <LawView s={s} law={c.myLaw.law} />
            </div>
          ) : (
            <div className="fp-card fp-muted">No rule locked in yet.</div>
          )}
        </Section>
      )}

      <Section title={`Cheats on your rule (${c.breachesOnMine.length})`}>
        {c.breachesOnMine.length === 0 ? (
          <div className="fp-muted">None yet. Suspicious.</div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {c.breachesOnMine.map((b, i) => (
              <button
                key={i}
                className="fp-btn"
                style={{ justifyContent: 'space-between' }}
                onClick={() => (c.myLaw ? replay(c.myLaw.law, b.breach, `Cheat by u/${b.hunter}`) : toast('No rule on file.'))}
              >
                <span>u/{b.hunter}</span>
                <span className="fp-display">−{b.damage} ▶</span>
              </button>
            ))}
          </div>
        )}
      </Section>

      <Section title="Top cheaters">
        <div className="fp-card" style={{ display: 'grid', gap: 4 }}>
          {c.hunters.map((h) => (
            <div key={h.rank} className="fp-row" style={{ justifyContent: 'space-between' }}>
              <span>
                #{h.rank} u/{h.username}
              </span>
              <span className="fp-display">{h.score}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Loopholes">
        {c.precedents.length === 0 ? (
          <div className="fp-muted">None found.</div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {c.precedents.map((p) => (
              <div key={p.signature} className="fp-card fp-row" style={{ justifyContent: 'space-between' }}>
                <span>
                  <Gavel size={14} style={{ display: 'inline' }} /> {p.name ?? 'Unnamed'}
                  <span className="fp-muted" style={{ fontSize: 12, display: 'block' }}>
                    u/{p.finder}
                  </span>
                </span>
                <span className="fp-display">{p.firstDamage}</span>
              </div>
            ))}
          </div>
        )}
      </Section>

      {c.stats && (
        <Section title="Stats">
          <div className="fp-card fp-row" style={{ justifyContent: 'space-around', textAlign: 'center' }}>
            <div><div className="fp-display" style={{ fontSize: 24 }}>{c.stats.streak}</div><div className="fp-muted" style={{ fontSize: 12 }}>Streak</div></div>
            <div><div className="fp-display" style={{ fontSize: 24 }}>{c.stats.bestRank ?? '—'}</div><div className="fp-muted" style={{ fontSize: 12 }}>Best rank</div></div>
            <div><div className="fp-display" style={{ fontSize: 24 }}>{c.stats.named}</div><div className="fp-muted" style={{ fontSize: 12 }}>Named</div></div>
          </div>
        </Section>
      )}

      <BottomSheet open={!!viewLaw} onClose={() => setViewLaw(null)} title={viewLaw?.name ?? ''}>
        {viewLaw && <LawView s={s} law={viewLaw.law} />}
      </BottomSheet>
    </div>
  );
};
