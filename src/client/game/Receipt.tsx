import type { SimResult } from '../../shared/types';
import { useGame } from './ctx';
import { traitOf } from './ui';

const Line = ({ l, v }: { l: string; v: number }) => (
  <div className="fp-row" style={{ justifyContent: 'space-between' }}>
    <span>{l}</span>
    <span>{v >= 0 ? `+${v}` : `−${-v}`}</span>
  </div>
);

/** Plain breakdown of a night: seated, turned away, lawsuit, score. */
export const Receipt = ({ sim }: { sim: SimResult }) => {
  const { scenario: s } = useGame();
  const byId = new Map(sim.queue.map((c) => [c.id, c]));
  const seated = sim.steps.filter((d) => d.to !== 'rejected').length;
  return (
    <div className="fp-display" style={{ fontSize: 14, lineHeight: 1.7 }}>
      <Line l={`Seated ${seated} ${s.claimantLabel}${seated === 1 ? '' : 's'}`} v={sim.breakdown.served} />
      {sim.steps
        .filter((d) => d.to === 'rejected' && d.delta !== 0)
        .map((d) => (
          <Line
            key={d.claimantId}
            l={`Turned away ${(byId.get(d.claimantId)?.traits ?? []).map((t) => traitOf(s, t)?.icon ?? '?').join('') || '🧳'}`}
            v={d.delta}
          />
        ))}
      {sim.lawsuit && <Line l="⚖ Lawsuit" v={sim.breakdown.lawsuit} />}
      <div style={{ fontWeight: 700, borderTop: '1px solid var(--rule)', marginTop: 4 }}>Score: {sim.score}</div>
    </div>
  );
};
