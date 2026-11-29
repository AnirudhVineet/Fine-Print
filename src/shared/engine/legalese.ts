import type { Action, Clause, Law, Scenario } from '../types';

const ACTION_TEXT: Record<Action, string> = {
  first: 'go first',
  special: 'take the {special}',
  last: 'go last',
  turnAway: 'turn away',
};

const traitOf = (s: Scenario, id: string) => s.traits.find((t) => t.id === id);

export const describeClause = (s: Scenario, clause: Clause): string => {
  const t = traitOf(s, clause.if);
  const act = ACTION_TEXT[clause.then].replace('{special}', s.specialLabel);
  return `${t?.icon ?? '?'} ${t?.label ?? clause.if} → ${act}`;
};

const PREAMBLES = [
  'Notwithstanding any prior arrangement,',
  'Pursuant to the standing order,',
  'For the avoidance of doubt,',
  'Subject to the foregoing,',
];

export const legalese = (s: Scenario, law: Law): string[] => {
  const who = s.claimantLabel;
  const out = law.clauses.map((cl, i) => {
    const t = traitOf(s, cl.if);
    const label = (t?.label ?? cl.if).toLowerCase();
    const subject = `any ${who} deemed "${label}"`;
    const pre = PREAMBLES[i % PREAMBLES.length]!;
    let body: string;
    switch (cl.then) {
      case 'first':
        body = `${subject} shall be attended to before all others`;
        break;
      case 'special':
        body = `${subject} shall be assigned the ${s.specialLabel}, failing which a ${s.normalLabel}`;
        break;
      case 'last':
        body = `${subject} shall be attended to only after all others`;
        break;
      case 'turnAway':
        body = `${subject} shall be refused service without appeal`;
        break;
    }
    return `§${i + 1}. ${pre} ${body}.`;
  });
  const rest =
    law.fallback === 'arrival'
      ? `all other ${who}s shall be served in strict order of arrival`
      : `all other ${who}s shall be served in reverse order of arrival`;
  out.push(`§${law.clauses.length + 1}. In all remaining cases, ${rest}.`);
  return out;
};
