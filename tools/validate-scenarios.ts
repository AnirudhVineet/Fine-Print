/**
 * Scenario validator. Run: `npx tsx tools/validate-scenarios.ts` (writes `par` back into the JSON files).
 * `validateScenario` is pure and is also called from tools/validate-scenarios.test.ts.
 *
 * Search strategy (stated honestly):
 *  - yield is computed for EVERY law up to `ink` clauses (exhaustive, cheap);
 *  - audits (the expensive part) run on: all 1-clause laws, up to TOP_AUDIT evenly-sampled top-yield laws,
 *    and SAMPLE_LAWS seeded-random laws. `par.bestFinal` is the best final among audited laws (a lower bound).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateScenario } from '../src/shared/scenarios/validate';

export { validateScenario, enumerateLaws, type ValidationReport } from '../src/shared/scenarios/validate';

const main = (): void => {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'shared', 'scenarios');
  const ids = [
    'inn-1', 'lifeboat-1', 'garage-1', 'cafeteria-1',
    'inn-2', 'lifeboat-2', 'garage-2', 'cafeteria-2',
    'inn-3', 'lifeboat-3', 'garage-3', 'cafeteria-3',
    'inn-4', 'lifeboat-4', 'garage-4', 'cafeteria-4',
  ];
  let failed = 0;
  for (const id of ids) {
    const path = join(dir, `${id}.json`);
    const raw: Record<string, unknown> = JSON.parse(readFileSync(path, 'utf8'));
    delete raw.par;
    const r = validateScenario(raw);
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${id}`, JSON.stringify(r.stats), r.par ? JSON.stringify(r.par) : '');
    for (const p of r.problems) console.log('   -', p);
    if (!r.ok) failed++;
    else {
      raw.par = r.par;
      writeFileSync(path, JSON.stringify(raw, null, 2) + '\n');
    }
  }
  if (failed) {
    console.log(`${failed} scenario(s) failed`);
    process.exit(1);
  }
};

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
