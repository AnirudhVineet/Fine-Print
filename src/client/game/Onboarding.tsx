import { useMemo, useState } from 'react';
import type { LawCard } from '../../shared/types';
import { api } from '../kit/api';
import { Weasel } from './art';
import { Breach } from './Breach';
import { useGame } from './ctx';
import { lawYield } from './engine';

/** First visit: breach a house law (3 skippable coach marks). */
export const Onboarding = ({ onDone }: { onDone: () => void }) => {
  const { scenario: s } = useGame();
  const [step, setStep] = useState<'card' | 'tutorial'>('card');
  const card = useMemo<LawCard>(() => {
    const t = s.traits[3] ?? s.traits[0];
    const law = { clauses: t ? [{ if: t.id, then: 'first' as const }] : [], fallback: 'arrival' as const };
    return { id: 'house:tutorial', owner: null, law, yield: lawYield(s, law), breaches: 0, final: null };
  }, [s]);
  const finish = () => {
    void api.onboarded().catch(() => undefined);
    onDone();
  };
  if (step === 'tutorial') return <Breach tutorial={{ card, onFinish: finish, onSkip: finish }} />;
  return (
    <div style={{ height: '100%', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
      <div>
        <Weasel size={96} />
        <h1 className="fp-display" style={{ fontSize: 24, margin: '12px 0 20px' }}>
          Someone wrote a law. Break it.
        </h1>
        <button className="fp-btn fp-primary" style={{ minHeight: 56, width: 200 }} onClick={() => setStep('tutorial')}>
          Show me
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
