import { useMemo, useState } from 'react';
import type { LawCard } from '../../shared/types';
import { api } from '../kit/api';
import { Breach } from './Breach';
import { useGame } from './ctx';
import { lawYield } from './engine';
import { IntroCards, intro } from './Help';

/** First visit: 3 skippable intro cards, then cheat a house rule (coach marks). */
export const Onboarding = ({ onDone }: { onDone: () => void }) => {
  const { scenario: s } = useGame();
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const card = useMemo<LawCard>(() => {
    const t = s.traits[3] ?? s.traits[0];
    const law = { clauses: t ? [{ if: t.id, then: 'first' as const }] : [], fallback: 'arrival' as const };
    return { id: 'house:tutorial', owner: null, law, yield: lawYield(s, law), breaches: 0, final: null };
  }, [s]);
  const finish = () => {
    void api.onboarded().catch(() => undefined);
    onDone();
  };
  if (step === 3) return <Breach tutorial={{ card, onFinish: finish, onSkip: finish }} />;
  return (
    <div style={{ height: '100%', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
      <div style={{ width: '100%' }}>
        <div className="fp-label">{step + 1} / 3</div>
        <IntroCards step={step} />
        <h1 className="fp-display" style={{ fontSize: 22, margin: '12px 0 20px' }} aria-live="polite">
          {intro(s)[step]}
        </h1>
        <button className="fp-btn fp-primary" style={{ minHeight: 56, width: 200 }} onClick={() => setStep((step + 1) as 1 | 2 | 3)}>
          {step === 2 ? 'Try a cheat' : 'Next'}
        </button>
        <div style={{ marginTop: 12 }}>
          <button className="fp-btn" style={{ border: 0, background: 'none' }} onClick={finish}>
            Skip
          </button>
        </div>
      </div>
    </div>
  );
};
