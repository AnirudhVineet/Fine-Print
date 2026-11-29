export type StampKind = 'LOCKED IN' | 'APPROVED' | 'LAWSUIT' | 'LOOPHOLE' | 'RULE HELD' | 'CASE CLOSED' | 'PERFECT NIGHT';
const tone: Record<StampKind, string> = {
  'LOCKED IN': 'blue',
  APPROVED: 'ok',
  LAWSUIT: '',
  LOOPHOLE: '',
  'RULE HELD': 'gold',
  'CASE CLOSED': '',
  'PERFECT NIGHT': 'ok',
};
/** CSS-only rubber stamp (works in the inline bundle too). */
export const Stamp = ({ kind, large }: { kind: StampKind; large?: boolean }) => (
  <span className={`fp-stamp ${tone[kind]} ${large ? 'lg' : ''}`} role="img" aria-label={kind}>
    {kind}
  </span>
);
