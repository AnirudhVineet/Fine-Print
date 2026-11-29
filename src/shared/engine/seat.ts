import type { Claimant, Scenario, SimResult, TraceStep } from '../types';
import { compile, maskOf } from './compile';
import { optimal } from './optimal';

/** A hand-picked seating: who gets the special resource, who gets the normal ones. Everyone else is turned away. */
export type Seating = { special: string | null; normal: string[] };

/** Validates a seating against capacity and the queue. null = ok. */
export const validateSeating = (s: Scenario, queue: Claimant[], seat: Seating): string | null => {
  const ids = new Set(queue.map((q) => q.id));
  const all = [...seat.normal, ...(seat.special ? [seat.special] : [])];
  if (seat.normal.length > s.resources.normal) return `only ${s.resources.normal} ${s.normalLabel}s`;
  if (all.some((id) => !ids.has(id))) return 'unknown guest';
  if (new Set(all).size !== all.length) return 'guest seated twice';
  return null;
};

/**
 * Score a seating chosen by hand (Doorman step). Same scoring as `simulate`; returns a SimResult so the
 * replay/receipt UI can be reused. Steps: seated (special, then normal in given order), then turned away.
 */
export const scoreSeating = (s: Scenario, queue: Claimant[], seat: Seating): SimResult => {
  const c = compile(s);
  const byId = new Map(queue.map((q) => [q.id, q]));
  const steps: TraceStep[] = [];
  let served = 0;
  let rejected = 0;
  const value = (q: Claimant) => c.sv[maskOf(c, q.traits)]!;
  const penalty = (q: Claimant) => c.pen[maskOf(c, q.traits)]!;
  const push = (q: Claimant, to: TraceStep['to'], slot: number) => {
    const delta = to === 'rejected' ? -penalty(q) : value(q);
    steps.push({ claimantId: q.id, rule: -1, action: 'fallback', to, slot, delta });
    if (to === 'rejected') rejected += delta;
    else served += delta;
  };
  if (seat.special) push(byId.get(seat.special)!, 'special', 0);
  seat.normal.forEach((id, i) => push(byId.get(id)!, 'normal', i));
  const seated = new Set([...seat.normal, ...(seat.special ? [seat.special] : [])]);
  for (const q of queue) if (!seated.has(q.id)) push(q, 'rejected', -1);
  const mand = s.mandate.specialTo;
  const hasMand = queue.some((q) => q.traits.includes(mand));
  const specialOk = !!seat.special && byId.get(seat.special)!.traits.includes(mand);
  const lawsuit = hasMand && !specialOk;
  const lawsuitPts = lawsuit ? -s.mandate.penalty : 0;
  return {
    queue,
    steps,
    lawsuit,
    breakdown: { served, rejected, lawsuit: lawsuitPts },
    score: served + rejected + lawsuitPts,
  };
};

/** Best possible score for the night (what a perfect doorman gets). */
export const bestSeatingScore = (s: Scenario, queue: Claimant[]): number => optimal(s, queue);
