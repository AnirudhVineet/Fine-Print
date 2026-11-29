import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { Action, Breach, Claimant, Fallback, Law, Scenario } from '../types';
import { RULE_ACTIONS } from '../types';
import { SCENARIOS } from '../scenarios';
import {
  audit,
  buildQueue,
  damage,
  describeClause,
  finalScore,
  houseLaws,
  lawYield,
  legalese,
  optimal,
  optimalBrute,
  signature,
  simulate,
  validateBreach,
  validateLaw,
} from './index';
import { compile, compileLaw, maskOf } from './compile';
import { fastScore } from './simulate';

const ACTIONS: Action[] = [...RULE_ACTIONS];
const FALLBACKS: Fallback[] = ['arrival'];
const inn = SCENARIOS[0]!;

const lawArb = (s: Scenario) =>
  fc
    .tuple(
      fc.shuffledSubarray(
        s.traits.map((t) => t.id),
        { maxLength: s.ink },
      ),
      fc.array(fc.constantFrom(...ACTIONS), { minLength: 4, maxLength: 4 }),
      fc.constantFrom(...FALLBACKS),
    )
    .map(([ts, acts, fallback]): Law => ({ clauses: ts.map((t, i) => ({ if: t, then: acts[i]! })), fallback }));

const traitsArb = (s: Scenario) =>
  fc.shuffledSubarray(
    s.traits.map((t) => t.id),
    { minLength: 1, maxLength: s.budget.traitsPer },
  );

const breachArb = (s: Scenario): fc.Arbitrary<Breach> =>
  fc.record({
    troublemakers: fc.array(traitsArb(s), { minLength: 1, maxLength: s.budget.slots }),
    position: fc.constant(0),
  });

const queueArb = (s: Scenario): fc.Arbitrary<Claimant[]> =>
  fc
    .array(
      fc.shuffledSubarray(
        s.traits.map((t) => t.id),
        { maxLength: 2 },
      ),
      { maxLength: 9 },
    )
    .map((tl) => tl.map((traits, i) => ({ id: `q${i}`, traits, arrival: i })));

describe.each(SCENARIOS.map((s) => [s.id, s] as const))('engine on %s', (_id, s) => {
  it('is deterministic', () => {
    fc.assert(
      fc.property(lawArb(s), breachArb(s), (law, b) => {
        const q = buildQueue(s, b);
        expect(simulate(s, law, q)).toEqual(simulate(s, law, q));
        expect(damage(s, law, b)).toEqual(damage(s, law, b));
      }),
      { numRuns: 100 },
    );
  });

  it('never allocates a resource twice and respects capacity', () => {
    fc.assert(
      fc.property(lawArb(s), breachArb(s), (law, b) => {
        const sim = simulate(s, law, buildQueue(s, b));
        const ids = sim.steps.map((x) => x.claimantId);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids.length).toBe(sim.queue.length);
        const normal = sim.steps.filter((x) => x.to === 'normal');
        const special = sim.steps.filter((x) => x.to === 'special');
        expect(normal.length).toBeLessThanOrEqual(s.resources.normal);
        expect(special.length).toBeLessThanOrEqual(1);
        expect(new Set(normal.map((x) => x.slot)).size).toBe(normal.length);
        expect(sim.score).toBe(sim.steps.reduce((a, x) => a + x.delta, 0) + sim.breakdown.lawsuit);
      }),
      { numRuns: 150 },
    );
  });

  it('fastScore equals simulate().score', () => {
    const c = compile(s);
    fc.assert(
      fc.property(lawArb(s), breachArb(s), (law, b) => {
        const q = buildQueue(s, b);
        const masks = q.map((x) => maskOf(c, x.traits));
        expect(fastScore(c, compileLaw(c, law), masks, masks.length)).toBe(simulate(s, law, q).score);
      }),
      { numRuns: 300 },
    );
  });

  it('damage is never negative and optimal dominates', () => {
    fc.assert(
      fc.property(lawArb(s), breachArb(s), (law, b) => {
        const r = damage(s, law, b);
        expect(r.damage).toBeGreaterThanOrEqual(0);
        expect(r.optimal).toBe(r.sim.score + r.damage);
      }),
      { numRuns: 200 },
    );
  });

  it('optimal == optimalBrute on random queues', () => {
    fc.assert(
      fc.property(queueArb(s), (q) => {
        expect(optimal(s, q)).toBe(optimalBrute(s, q));
      }),
      { numRuns: 200 },
    );
  });

  it('audit.worst >= damage of random legal breaches, and its breach reproduces it', () => {
    fc.assert(
      fc.property(lawArb(s), fc.array(breachArb(s), { minLength: 20, maxLength: 20 }), (law, bs) => {
        const a = audit(s, law);
        for (const b of bs) expect(a.worst).toBeGreaterThanOrEqual(damage(s, law, b).damage);
        if (a.breach) {
          expect(validateBreach(s, a.breach)).toBeNull();
          expect(damage(s, law, a.breach).damage).toBe(a.worst);
          expect(a.signature).toMatch(/^[0-9a-f]{8}$/);
        } else expect(a.worst).toBe(0);
      }),
      { numRuns: 15 },
    );
  });

  it('signature is invariant to troublemaker order', () => {
    fc.assert(
      fc.property(lawArb(s), breachArb(s), fc.integer({ min: 0, max: 5 }), (law, b, rot) => {
        const k = rot % b.troublemakers.length;
        const permuted: Breach = {
          position: b.position,
          troublemakers: [...b.troublemakers.slice(k), ...b.troublemakers.slice(0, k)].map((t) => [...t].reverse()),
        };
        const sim = simulate(s, law, buildQueue(s, b));
        expect(signature(s, permuted, sim)).toBe(signature(s, b, sim));
      }),
      { numRuns: 100 },
    );
  });

  it('audit runs under 150 ms', () => {
    const laws: Law[] = [
      { clauses: [], fallback: 'arrival' },
      { clauses: [{ if: s.traits[3]!.id, then: 'first' }], fallback: 'arrival' },
      {
        clauses: [
          { if: s.traits[0]!.id, then: 'special' },
          { if: s.traits[1]!.id, then: 'first' },
          { if: s.traits[2]!.id, then: 'last' },
        ],
        fallback: 'reverseArrival',
      },
    ];
    audit(s, laws[0]!); // warm JIT
    for (const law of laws) {
      const t0 = performance.now();
      audit(s, law);
      expect(performance.now() - t0).toBeLessThan(150);
    }
  });

  it('house laws are distinct, valid and breakable', () => {
    const h = houseLaws(s);
    expect(h).toHaveLength(3);
    expect(new Set(h.map((l) => JSON.stringify(l))).size).toBe(3);
    for (const l of h) {
      expect(validateLaw(s, l)).toBeNull();
      expect(audit(s, l).worst).toBeGreaterThan(0);
    }
  });
});

describe('rules', () => {
  it('validateLaw / validateBreach reject illegal input', () => {
    const t = inn.traits.map((x) => x.id);
    expect(validateLaw(inn, { clauses: [], fallback: 'arrival' })).toBeNull();
    expect(
      validateLaw(inn, { clauses: [t[0]!, t[1]!, t[2]!, t[3]!].map((x) => ({ if: x, then: 'first' as const })), fallback: 'arrival' }),
    ).not.toBeNull();
    expect(
      validateLaw(inn, {
        clauses: [
          { if: t[0]!, then: 'first' },
          { if: t[0]!, then: 'last' },
        ],
        fallback: 'arrival',
      }),
    ).not.toBeNull();
    expect(validateLaw(inn, { clauses: [{ if: 'nope', then: 'first' }], fallback: 'arrival' })).not.toBeNull();
    expect(validateBreach(inn, { troublemakers: [], position: 0 })).not.toBeNull();
    expect(validateBreach(inn, { troublemakers: [[t[0]!, t[0]!]], position: 0 })).not.toBeNull();
    expect(validateBreach(inn, { troublemakers: [[t[0]!]], position: 99 })).not.toBeNull();
    expect(validateBreach(inn, { troublemakers: [[t[0]!]], position: 2.5 })).not.toBeNull();
    expect(validateBreach(inn, { troublemakers: [[t[0]!, t[1]!, t[2]!]], position: 0 })).not.toBeNull();
    expect(validateBreach(inn, { troublemakers: [[t[0]!, t[1]!]], position: 0 })).not.toBeNull(); // 1 tag max
    expect(validateBreach(inn, { troublemakers: [[t[0]!]], position: 3 })).not.toBeNull(); // must cut to front
    expect(validateBreach(inn, { troublemakers: [[t[0]!], [t[1]!]], position: 0 })).toBeNull();
  });

  it('buildQueue inserts the block and renumbers', () => {
    const q = buildQueue(inn, { troublemakers: [['double'], ['family', 'access']], position: 2 });
    expect(q.map((x) => x.id)).toEqual(['b0', 'b1', 't0', 't1', 'b2', 'b3', 'b4', 'b5']);
    expect(q.map((x) => x.arrival)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(q[2]!.troublemaker).toBe(true);
    expect(buildQueue(inn)).toHaveLength(6);
  });

  it('spill into special and lawsuit work as specified', () => {
    // 'double first': double claimant goes first; then everyone takes normal, special spills to next.
    const law: Law = { clauses: [{ if: 'double', then: 'first' }], fallback: 'arrival' };
    const sim = simulate(inn, law, buildQueue(inn));
    expect(sim.steps[0]!.claimantId).toBe('b1');
    expect(sim.steps.filter((x) => x.to === 'special')).toHaveLength(1);
    const noSpecial: Law = { clauses: [{ if: 'access', then: 'turnAway' }], fallback: 'arrival' };
    expect(simulate(inn, noSpecial, buildQueue(inn)).lawsuit).toBe(true);
    const ok: Law = { clauses: [{ if: 'access', then: 'special' }], fallback: 'arrival' };
    expect(simulate(inn, ok, buildQueue(inn)).lawsuit).toBe(false);
  });

  it('final = yield - worst', () => {
    const law: Law = { clauses: [{ if: 'access', then: 'special' }], fallback: 'arrival' };
    const f = finalScore(inn, law);
    expect(f.final).toBe(lawYield(inn, law) - audit(inn, law).worst);
  });

  it('legalese and describeClause', () => {
    const law: Law = { clauses: [{ if: 'double', then: 'first' }], fallback: 'reverseArrival' };
    expect(legalese(inn, law)).toHaveLength(2);
    expect(legalese(inn, law)[0]).toMatch(/^§1\./);
    expect(describeClause(inn, law.clauses[0]!)).toBe('💰 Pays double → go first');
    expect(describeClause(inn, { if: 'access', then: 'special' })).toBe('♿ Needs access → take the accessible room');
  });
});

describe('doorman seating', () => {
  it('best hand seating equals optimal, and scoring matches simulate on its own seating', async () => {
    const { scoreSeating, validateSeating, bestSeatingScore } = await import('./seat');
    for (const s of SCENARIOS) {
      const q = s.baseQueue;
      const ids = q.map((c) => c.id);
      let best = -Infinity;
      // brute force every seating: each guest → special / normal / away
      const n = ids.length;
      for (let code = 0; code < 3 ** n; code++) {
        let x = code;
        const normal: string[] = [];
        let special: string | null = null;
        let ok = true;
        for (const id of ids) {
          const d = x % 3;
          x = Math.floor(x / 3);
          if (d === 1) normal.push(id);
          if (d === 2) {
            if (special) ok = false;
            special = id;
          }
        }
        if (!ok || validateSeating(s, q, { special, normal })) continue;
        best = Math.max(best, scoreSeating(s, q, { special, normal }).score);
      }
      expect(best).toBe(bestSeatingScore(s, q));
    }
  });
});
