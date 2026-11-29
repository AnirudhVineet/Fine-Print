import type { Fallback, Law, Scenario } from '../types';
import { RULE_ACTIONS } from '../types';
import { audit, lawYield } from './audit';

export { validateLaw, validateBreach, buildQueue, simulate } from './simulate';
export { optimal, optimalBrute } from './optimal';
export { damage, lawYield, audit, finalScore } from './audit';
export { signature } from './signature';
export { legalese, describeClause } from './legalese';
export { scoreSeating, validateSeating, bestSeatingScore, type Seating } from './seat';

const ACTIONS = RULE_ACTIONS;
const FALLBACKS: Fallback[] = ['arrival'];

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

/**
 * 3 naive 1-clause "house" laws that are clearly breakable, chosen to be varied:
 * each uses a different trait, and actions differ where possible. Most damage first.
 */
const houseCache = new Map<string, Law[]>();
export const houseLaws = (s: Scenario): Law[] => {
  const hit = houseCache.get(s.id);
  if (hit) return hit;
  const ranked = oneClauseLaws(s)
    .map((law, idx) => ({ law, idx, worst: audit(s, law).worst, y: lawYield(s, law) }))
    .filter((x) => x.worst > 0)
    .sort((a, b) => b.worst - a.worst || b.y - a.y || a.idx - b.idx);
  const out: typeof ranked = [];
  const pick = (strictAction: boolean) => {
    for (const x of ranked) {
      if (out.length >= 3) return;
      const c = x.law.clauses[0]!;
      if (out.some((o) => o.law.clauses[0]!.if === c.if)) continue;
      if (strictAction && out.some((o) => o.law.clauses[0]!.then === c.then)) continue;
      out.push(x);
    }
  };
  pick(true);
  pick(false);
  const laws = out.map((x) => x.law);
  houseCache.set(s.id, laws);
  return laws;
};
