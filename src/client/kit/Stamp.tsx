export type StampKind = 'SIGNED' | 'APPROVED' | 'LAWSUIT' | 'OVERRULED' | 'CASE CLOSED';
const tone: Record<StampKind, string> = {
  SIGNED: 'blue',
  APPROVED: 'ok',
  LAWSUIT: '',
  OVERRULED: 'gold',
  'CASE CLOSED': '',
};
/** CSS-only rubber stamp (works in the inline bundle too). */
export const Stamp = ({ kind, large }: { kind: StampKind; large?: boolean }) => (
  <span className={`fp-stamp ${tone[kind]} ${large ? 'lg' : ''}`} role="img" aria-label={kind}>
    {kind}
  </span>
);
