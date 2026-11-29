import type { Action, Fallback, Law, Scenario } from '../types';
import { audit, lawYield } from './audit';

export { validateLaw, validateBreach, buildQueue, simulate } from './simulate';
export { optimal, optimalBrute } from './optimal';
export { damage, lawYield, audit, finalScore } from './audit';
export { signature } from './signature';
export { legalese, describeClause } from './legalese';

const ACTIONS: Action[] = ['first', 'special', 'last', 'turnAway'];
const FALLBACKS: Fallback[] = ['arrival', 'reverseArrival'];

/** All 1-clause laws (every trait x action x fallback). */
export const oneClauseLaws = (s: Scenario): Law[] => {
  const out: Law[] = [];
  for (const t of s.traits) {
    for (const a of ACTIONS) {
      for (const f of FALLBACKS) out.push({ clauses: [{ if: t.id, then: a }], fallback: f });
    }
  }
  return out;
};

/** The 3 naive 1-clause laws with the highest audit damage (tiebreak: higher yield), distinct. */
export const houseLaws = (s: Scenario): Law[] =>
  oneClauseLaws(s)
    .map((law, idx) => ({ law, idx, worst: audit(s, law).worst, y: lawYield(s, law) }))
    .sort((a, b) => b.worst - a.worst || b.y - a.y || a.idx - b.idx)
    .slice(0, 3)
    .map((x) => x.law);
