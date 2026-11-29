import { BottomSheet } from '../kit/BottomSheet';
import { PointsTable } from './ui';
import { useGame } from './ctx';

export const HowTo = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const { scenario: s } = useGame();
  return (
    <BottomSheet open={open} onClose={onClose} title="How to play">
      <div style={{ display: 'grid', gap: 10, fontSize: 14 }}>
        <div>
          <b>1 Seat.</b> You run the door. {s.resources.normal} {s.normalLabel}s plus 1 {s.specialLabel}, {s.baseQueue.length} {s.claimantLabel}s. Tap who gets in.
        </div>
        <div>
          <b>2 Note.</b> Tonight you&apos;re off duty. Write a note (up to {s.ink} rules) telling the doorman who gets in. Fake guests 🦦 will try to exploit it.
        </div>
        <div>
          <b>3 Cheat.</b> Send fake guests to the front of the line to make someone else&apos;s note fail.
        </div>
        <div className="fp-label">Points</div>
        <PointsTable s={s} />
        <div>Your final = Score − the worst cheat anyone could find. Revealed tomorrow.</div>
      </div>
    </BottomSheet>
  );
};
