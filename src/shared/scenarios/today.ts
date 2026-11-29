import type { Scenario } from '../types';
import { SCENARIOS, scenarioById } from './index';
import { TWIST_IDS } from './twists';
import { validateScenario } from './validate';

/* Server-side (and tests): picks today's playable scenario. Kept out of index.ts so the feed card bundle stays tiny. */

const mod = (a: number, n: number) => ((a % n) + n) % n;
const MAX_ROLLS = 12;
const dayCache = new Map<number, Scenario>();

/**
 * Today's scenario = base rotation (16) × twist rotation (5) × a seeded random line of guests drawn from a
 * pool of 8 guest types. Same for every player. Re-rolls (deterministically) until the day passes the
 * playability validator; falls back to the hand-made line if none does.
 */
export const scenarioForDay = (day: number): Scenario => {
  const hit = dayCache.get(day);
  if (hit) return hit;
  const base = SCENARIOS[mod(day, SCENARIOS.length)]!;
  const twist = TWIST_IDS[mod(day, TWIST_IDS.length)]!;
  let pick = scenarioById(`${base.id}~${twist}`)!;
  for (let k = 0; k < MAX_ROLLS; k++) {
    const s = scenarioById(`${base.id}~${twist}~d${day}.${k}`)!;
    if (validateScenario(s).ok) {
      pick = s;
      break;
    }
  }
  dayCache.set(day, pick);
  return pick;
};
