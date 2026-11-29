import type { Action, Law, Scenario, TraitId } from '../types';

/** Bitmask-compiled view of a scenario for fast scoring. Cached per scenario object. */
export type Compiled = {
  s: Scenario;
  bit: Map<TraitId, number>;
  sv: Int32Array; // served value by trait mask
  pen: Int32Array; // reject penalty magnitude by trait mask
  mandBit: number;
  normal: number;
  mandPenalty: number;
  baseMasks: number[];
  /** memo of optimal(): key = encoded sorted troublemaker option tuple */
  optMemo: Map<number, number>;
};

const cache = new WeakMap<Scenario, Compiled>();

export const maskOf = (c: Compiled, traits: readonly TraitId[]): number => {
  let m = 0;
  for (const t of traits) m |= c.bit.get(t) ?? 0;
  return m;
};

export const compile = (s: Scenario): Compiled => {
  const hit = cache.get(s);
  if (hit) return hit;
  const bit = new Map<TraitId, number>();
  s.traits.forEach((t, i) => bit.set(t.id, 1 << i));
  const size = 1 << s.traits.length;
  const sv = new Int32Array(size);
  const pen = new Int32Array(size);
  for (let m = 0; m < size; m++) {
    let v = s.values.filled;
    let p = 0;
    s.traits.forEach((t, i) => {
      if (m & (1 << i)) {
        v += s.values.perTrait[t.id] ?? 0;
        p += s.values.turnAwayPenalty[t.id] ?? 0;
      }
    });
    sv[m] = v;
    pen[m] = p;
  }
  const c: Compiled = {
    s,
    bit,
    sv,
    pen,
    mandBit: bit.get(s.mandate.specialTo) ?? 0,
    normal: s.resources.normal,
    mandPenalty: s.mandate.penalty,
    baseMasks: [],
    optMemo: new Map(),
  };
  c.baseMasks = s.baseQueue.map((q) => maskOf(c, q.traits));
  cache.set(s, c);
  return c;
};

export const ACT: Record<Action, number> = { first: 0, special: 1, last: 2, turnAway: 3 };

export type CompiledLaw = { cb: number[]; ca: number[]; rev: boolean };

export const compileLaw = (c: Compiled, law: Law): CompiledLaw => ({
  cb: law.clauses.map((cl) => c.bit.get(cl.if) ?? 0),
  ca: law.clauses.map((cl) => ACT[cl.then]),
  rev: law.fallback === 'reverseArrival',
});
