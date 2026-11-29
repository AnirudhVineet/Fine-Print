import type { Claimant, Scenario, TraitDef } from '../types';
import { EXTRA_TRAITS } from './pool';

/** mulberry32 — tiny deterministic PRNG. */
const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const shuffle = <T>(xs: T[], r: () => number): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};

/**
 * Same for every player on a given day: draws 5 guest types from the place's pool of 8 (mandate type always in,
 * listed first) and generates a fresh line of guests. `attempt` lets the caller re-roll deterministically
 * if a draw fails the playability check.
 */
export const dailyGuests = (base: Scenario, day: number, attempt: number): Scenario => {
  const r = rng((day + 1) * 7919 + attempt * 104729 + base.id.length * 31);
  const s: Scenario = structuredClone(base);
  const mandate = base.traits.find((t) => t.id === base.mandate.specialTo)!;

  // Pool = base types (with the base scenario's values) + extra types for this place.
  const pool: { def: TraitDef; value: number; penalty: number }[] = [
    ...base.traits
      .filter((t) => t.id !== mandate.id)
      .map((def) => ({ def, value: base.values.perTrait[def.id] ?? 0, penalty: base.values.turnAwayPenalty[def.id] ?? 0 })),
    ...EXTRA_TRAITS[base.skin].map(({ value, penalty, ...def }) => ({ def, value, penalty })),
  ];
  const picked = shuffle(pool, r).slice(0, base.traits.length - 1);

  s.traits = [mandate, ...picked.map((p) => p.def)];
  s.values = {
    filled: base.values.filled,
    perTrait: Object.fromEntries([[mandate.id, base.values.perTrait[mandate.id] ?? 0], ...picked.map((p) => [p.def.id, p.value])]),
    turnAwayPenalty: Object.fromEntries([
      [mandate.id, base.values.turnAwayPenalty[mandate.id] ?? 0],
      ...picked.map((p) => [p.def.id, p.penalty]),
    ]),
  };

  // Fresh line: same length as the base line. Guarantees: ≥1 mandate guest, ≥1 two-tag guest, ≤1 tagless guest.
  const ids = s.traits.map((t) => t.id);
  const others = ids.slice(1);
  const n = base.baseQueue.length;
  const line: string[][] = [[mandate.id]];
  line.push(shuffle(others, r).slice(0, 2));
  let tagless = 0;
  while (line.length < n) {
    const roll = r();
    if (roll < 0.12 && tagless === 0) {
      line.push([]);
      tagless++;
    } else if (roll < 0.35) {
      line.push(shuffle(ids, r).slice(0, 2));
    } else {
      line.push([ids[Math.floor(r() * ids.length)]!]);
    }
  }
  s.baseQueue = shuffle(line, r).map((traits, i): Claimant => ({ id: `b${i}`, traits, arrival: i }));
  delete s.par;
  return s;
};
