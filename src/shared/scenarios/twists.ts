import type { Claimant, Scenario, Twist, TwistId } from '../types';

/**
 * Daily twists. 5 (odd, coprime with 16 scenarios) so scenario × twist pairs only repeat every 80 days.
 * Each twist rewrites the base scenario; copy is templated from the scenario's own labels.
 */
export const TWIST_IDS: readonly TwistId[] = ['inspector', 'vip', 'repairs', 'rush', 'reviews'];

const richest = (s: Scenario) =>
  [...s.traits].sort((a, b) => (s.values.perTrait[b.id] ?? 0) - (s.values.perTrait[a.id] ?? 0))[0]!;

const plural = (w: string) => (w.endsWith('s') ? w : `${w}s`);

export const applyTwist = (base: Scenario, id: TwistId): Scenario => {
  const s: Scenario = structuredClone(base);
  const mand = s.traits.find((t) => t.id === s.mandate.specialTo)!;
  let twist: Twist;
  switch (id) {
    case 'inspector':
      s.mandate.penalty *= 2;
      twist = { id, icon: '🕵', title: 'Inspector visiting', blurb: `Lawsuits cost double. Mind the ${mand.icon} ${s.specialLabel}.` };
      break;
    case 'vip': {
      const r = richest(s);
      s.values.perTrait[r.id] = (s.values.perTrait[r.id] ?? 0) * 2;
      twist = { id, icon: '✨', title: 'VIP night', blurb: `${r.icon} ${r.label} guests are worth double.` };
      break;
    }
    case 'repairs':
      s.resources.normal = Math.max(1, s.resources.normal - 1);
      twist = { id, icon: '🚧', title: 'Closed for repairs', blurb: `One fewer ${s.normalLabel} tonight.` };
      break;
    case 'rush': {
      const r = richest(s);
      const n = s.baseQueue.length;
      const extra: Claimant[] = [
        { id: `b${n}`, traits: [r.id], arrival: n },
        { id: `b${n + 1}`, traits: [mand.id], arrival: n + 1 },
      ];
      s.baseQueue = [...s.baseQueue, ...extra];
      twist = { id, icon: '⏰', title: 'Rush hour', blurb: `Two extra ${plural(s.claimantLabel)} in line.` };
      break;
    }
    case 'reviews':
      for (const k of Object.keys(s.values.turnAwayPenalty)) s.values.turnAwayPenalty[k] = (s.values.turnAwayPenalty[k] ?? 0) * 2;
      twist = { id, icon: '⭐', title: 'Review week', blurb: `Turning ${plural(s.claimantLabel)} away costs double.` };
      break;
  }
  s.id = `${base.id}~${id}`;
  s.twist = twist;
  delete s.par; // par is for the base scenario only
  return s;
};
