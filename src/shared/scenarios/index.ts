import type { Scenario, TwistId } from '../types';
import { TWIST_IDS, applyTwist } from './twists';
import { dailyGuests } from './daily';
import inn1 from './inn-1.json';
import lifeboat1 from './lifeboat-1.json';
import garage1 from './garage-1.json';
import cafeteria1 from './cafeteria-1.json';
import inn2 from './inn-2.json';
import lifeboat2 from './lifeboat-2.json';
import garage2 from './garage-2.json';
import cafeteria2 from './cafeteria-2.json';
import inn3 from './inn-3.json';
import lifeboat3 from './lifeboat-3.json';
import garage3 from './garage-3.json';
import cafeteria3 from './cafeteria-3.json';
import inn4 from './inn-4.json';
import lifeboat4 from './lifeboat-4.json';
import garage4 from './garage-4.json';
import cafeteria4 from './cafeteria-4.json';

/** Rotation order: Inn → Lifeboat → Garage → Cafeteria, four variants per skin, difficulty rising per skin. */
export const SCENARIOS: Scenario[] = [
  inn1, lifeboat1, garage1, cafeteria1,
  inn2, lifeboat2, garage2, cafeteria2,
  inn3, lifeboat3, garage3, cafeteria3,
  inn4, lifeboat4, garage4, cafeteria4,
] as Scenario[];

const built = new Map<string, Scenario>();

/**
 * Resolves scenario ids:
 *   'inn-1'                 base scenario (JSON)
 *   'inn-1~vip'             base + twist
 *   'inn-1~vip~d12.0'       base + today's random guests (day 12, attempt 0) + twist  ← what days use
 * Built scenarios are memoized (the engine caches by object identity).
 */
export const scenarioById = (id: string): Scenario | undefined => {
  const [baseId, twistId, roll] = id.split('~');
  const base = SCENARIOS.find((s) => s.id === baseId);
  if (!base || !twistId) return base;
  if (!TWIST_IDS.includes(twistId as TwistId)) return undefined;
  const hit = built.get(id);
  if (hit) return hit;
  let src = base;
  if (roll) {
    const m = /^d(-?\d+)\.(\d+)$/.exec(roll);
    if (!m) return undefined;
    src = dailyGuests(base, Number(m[1]), Number(m[2]));
  }
  const s = applyTwist(src, twistId as TwistId);
  s.id = id;
  built.set(id, s);
  return s;
};

