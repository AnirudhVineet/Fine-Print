import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '../src/shared/scenarios';
import { validateScenario } from './validate-scenarios';

describe('scenario validator', () => {
  it('registers 4 scenarios in rotation order', () => {
    expect(SCENARIOS.map((s) => s.skin)).toEqual(['inn', 'lifeboat', 'garage', 'cafeteria']);
  });
  it.each(SCENARIOS.map((s) => [s.id, s] as const))('%s passes', (_id, s) => {
    const r = validateScenario(s);
    expect(r.problems).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.par?.bestFinal).toBe(s.par?.bestFinal);
    expect(r.par?.bestYield).toBe(s.par?.bestYield);
  });
  it('rejects a bad scenario', () => {
    expect(validateScenario({ id: 'x' }).ok).toBe(false);
  });
});
