import { Stamp } from '../kit/Stamp';
import { useCountdown } from '../kit/hooks';
import { Weasel } from './art';
import { useGame } from './ctx';

export const DayEnd = () => {
  const g = useGame();
  const c = useCountdown(g.caseData.msToRollover);
  return (
    <div className="fp-card" style={{ textAlign: 'center', padding: 20 }}>
      <Stamp kind="CASE CLOSED" large />
      <div style={{ margin: '12px 0' }}>
        <Weasel size={56} />
      </div>
      <div className="fp-display" style={{ fontWeight: 700 }}>
        Out of subpoenas.
      </div>
      <div className="fp-muted" style={{ fontSize: 14, margin: '6px 0' }}>
        Hunter points: {g.hunterPoints} · Streak: {g.streak}
      </div>
      <div className="fp-display" style={{ fontSize: 24 }}>
        {c.text}
      </div>
      <div className="fp-muted" style={{ fontSize: 14, marginBottom: 12 }}>
        Come back for the verdict.
      </div>
      <button className="fp-btn" onClick={() => g.go('court')}>
        See your court
      </button>
    </div>
  );
};
