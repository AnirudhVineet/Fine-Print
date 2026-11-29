import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '../src/shared/scenarios';
import { validateScenario } from './validate-scenarios';

describe('scenario validator', () => {
  it('registers 16 scenarios in rotation order', () => {
    const skins = ['inn', 'lifeboat', 'garage', 'cafeteria'];
    expect(SCENARIOS.map((s) => s.skin)).toEqual(Array.from({ length: 16 }, (_, i) => skins[i % 4]));
    expect(SCENARIOS.map((s) => s.id)).toEqual(Array.from({ length: 16 }, (_, i) => `${skins[i % 4]}-${Math.floor(i / 4) + 1}`));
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
