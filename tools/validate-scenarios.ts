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
import type { Action, Fallback, Law, Scenario } from '../src/shared/types';
import { RULE_ACTIONS } from '../src/shared/types';
import { scenarioSchema } from '../src/shared/scenarios/schema';
import { audit, buildQueue, houseLaws, lawYield, oneClauseLaws } from '../src/shared/engine';

const ACTIONS: readonly Action[] = RULE_ACTIONS;
const FALLBACKS: Fallback[] = ['arrival'];
const TOP_AUDIT = 60;
const SAMPLE_LAWS = 150;

export type ValidationReport = {
  id: string;
  ok: boolean;
  problems: string[];
  par: { bestFinal: number; bestYield: number } | null;
  stats: {
    lawsEnumerated: number;
    lawsAudited: number;
    distinctOneClauseSignatures: number;
    topYieldLaws: number;
    maxAuditMs: number;
    houseWorst: number[];
  };
};

export const enumerateLaws = (s: Scenario): Law[] => {
  const ids = s.traits.map((t) => t.id);
  const out: Law[] = [];
  const rec = (clauses: Law['clauses']): void => {
    for (const f of FALLBACKS) out.push({ clauses: [...clauses], fallback: f });
    if (clauses.length >= s.ink) return;
    for (const t of ids) {
      if (clauses.some((c) => c.if === t)) continue;
      for (const a of ACTIONS) rec([...clauses, { if: t, then: a }]);
    }
  };
  rec([]);
  return out;
};

const mulberry32 = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const evenSample = <T>(xs: T[], k: number): T[] => {
  if (xs.length <= k) return xs;
  return Array.from({ length: k }, (_, i) => xs[Math.floor((i * xs.length) / k)]!);
};

export const validateScenario = (raw: unknown): ValidationReport => {
  const parsed = scenarioSchema.safeParse(raw);
  const id = typeof (raw as { id?: unknown })?.id === 'string' ? (raw as { id: string }).id : '?';
  const empty = { lawsEnumerated: 0, lawsAudited: 0, distinctOneClauseSignatures: 0, topYieldLaws: 0, maxAuditMs: 0, houseWorst: [] };
  if (!parsed.success) {
    return {
      id,
      ok: false,
      problems: parsed.error.issues.map((i) => `schema: ${i.path.join('.')} ${i.message}`),
      par: null,
      stats: empty,
    };
  }
  const s = raw as Scenario;
  const problems: string[] = [];
  let maxMs = 0;
  const timedAudit = (law: Law) => {
    const t0 = performance.now();
    const a = audit(s, law);
    maxMs = Math.max(maxMs, performance.now() - t0);
    return a;
  };
  audit(s, { clauses: [], fallback: 'arrival' }); // warm up

  // 1. exploit signatures across naive 1-clause laws
  const sigs = new Set<string>();
  const audited = new Map<string, { law: Law; yield: number; worst: number }>();
  const record = (law: Law) => {
    const key = JSON.stringify(law);
    const hit = audited.get(key);
    if (hit) return hit;
    const a = timedAudit(law);
    const r = { law, yield: lawYield(s, law), worst: a.worst, sig: a.signature };
    audited.set(key, r);
    return r as typeof r;
  };
  for (const law of oneClauseLaws(s)) {
    const a = timedAudit(law);
    if (a.signature) sigs.add(a.signature);
    audited.set(JSON.stringify(law), { law, yield: lawYield(s, law), worst: a.worst });
  }
  if (sigs.size < 3) problems.push(`only ${sigs.size} distinct exploit signatures against 1-clause laws (need >= 3)`);

  // 2. tradeoff: no top-yield law with zero damage
  const all = enumerateLaws(s);
  const ys = all.map((law) => lawYield(s, law));
  const top = Math.max(...ys);
  const topLaws = all.filter((_, i) => ys[i] === top);
  for (const law of evenSample(topLaws, TOP_AUDIT)) {
    const r = record(law);
    if (r.worst === 0) {
      problems.push(`ironclad top-yield law exists (yield ${top}): ${JSON.stringify(law)}`);
      break;
    }
  }

  // sampled laws for par
  const rnd = mulberry32(s.id.split('').reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7));
  for (let i = 0; i < SAMPLE_LAWS; i++) record(all[Math.floor(rnd() * all.length)]!);

  // 3. house laws breakable
  const house = houseLaws(s);
  const houseWorst = house.map((l) => audit(s, l).worst);
  if (houseWorst.length !== 3 || houseWorst.some((w) => w <= 0)) problems.push(`house laws not all breakable: ${houseWorst.join(',')}`);

  // 4. audit perf
  if (maxMs >= 150) problems.push(`audit too slow: ${maxMs.toFixed(0)} ms`);

  const bestFinal = Math.max(...[...audited.values()].map((r) => r.yield - r.worst));
  if (buildQueue(s).length < 5) problems.push('base queue too short');
  return {
    id,
    ok: problems.length === 0,
    problems,
    par: { bestFinal, bestYield: top },
    stats: {
      lawsEnumerated: all.length,
      lawsAudited: audited.size,
      distinctOneClauseSignatures: sigs.size,
      topYieldLaws: topLaws.length,
      maxAuditMs: Math.round(maxMs * 10) / 10,
      houseWorst,
    },
  };
};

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
