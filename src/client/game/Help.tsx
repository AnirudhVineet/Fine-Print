import { BottomSheet } from '../kit/BottomSheet';
import { Token, PointsTable } from './ui';
import type { Scenario } from '../../shared/types';
import { useGame } from './ctx';

export const intro = (s: Scenario): string[] => [
  `${s.resources.normal + 1} ${s.normalLabel}s (1 is the ${s.specialLabel}). ${s.baseQueue.length} ${s.claimantLabel}s. You decide who gets in.`,
  `Others sneak in fake ${s.claimantLabel}s 🦦 to break your rule.`,
  "Best rule: scores high and can't be cheated.",
];

export const HowTo = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const { scenario: s } = useGame();
  return (
    <BottomSheet open={open} onClose={onClose} title="How to play">
      <div style={{ display: 'grid', gap: 10, fontSize: 14 }}>
        <div>
          <b>1.</b> {intro(s)[0]}
        </div>
        <div>
          <b>2.</b> {intro(s)[1]}
        </div>
        <div>
          <b>3.</b> {intro(s)[2]}
        </div>
        <div className="fp-label">Points</div>
        <PointsTable s={s} />
        <div>
          Your final = Score − the worst cheat anyone could find. Revealed tomorrow.
        </div>
      </div>
    </BottomSheet>
  );
};

export const IntroCards = ({ step }: { step: 0 | 1 | 2 }) => {
  const { scenario: s } = useGame();
  return (
    <div style={{ minHeight: 120, display: 'grid', placeItems: 'center' }}>
      {step === 0 && (
        <div>
          <div className="fp-row" style={{ justifyContent: 'center', flexWrap: 'wrap', marginBottom: 12 }} aria-label="Resources">
            {Array.from({ length: s.resources.normal + 1 }, (_, i) => (
              <span
                key={i}
                aria-hidden
                style={{ width: 40, height: 40, borderRadius: 8, border: `2px dashed ${i === s.resources.normal ? 'var(--gold)' : 'var(--ink-muted)'}` }}
              />
            ))}
          </div>
          <div className="fp-row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            {s.baseQueue.map((c) => (
              <Token key={c.id} s={s} c={c} />
            ))}
          </div>
        </div>
      )}
      {step === 1 && (
        <div className="fp-row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          <Token s={s} c={{ traits: s.traits[3] ? [s.traits[3].id] : [], troublemaker: true }} />
          <Token s={s} c={{ traits: s.traits[1] ? [s.traits[1].id] : [], troublemaker: true }} />
          <span style={{ fontSize: 14 }}>→</span>
          {s.baseQueue.slice(0, 3).map((c) => (
            <Token key={c.id} s={s} c={c} />
          ))}
        </div>
      )}
      {step === 2 && <div style={{ fontSize: 48 }} aria-hidden>🛡️</div>}
    </div>
  );
};
