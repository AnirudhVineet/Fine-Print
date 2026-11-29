import type { AuditResult, Breach, DamageResult, Law, Scenario, TraitId } from '../types';
import { CUT_POSITION } from '../types';
import { compile, compileLaw, type Compiled } from './compile';
import { optimal, optimalMasks } from './optimal';
import { buildQueue, fastScore, simulate } from './simulate';
import { signature } from './signature';

export const damage = (s: Scenario, law: Law, b: Breach): DamageResult => {
  const queue = buildQueue(s, b);
  const sim = simulate(s, law, queue);
  const opt = optimal(s, queue);
  return { damage: opt - sim.score, optimal: opt, sim };
};

export const lawYield = (s: Scenario, law: Law): number => simulate(s, law, buildQueue(s)).score;

/** All troublemaker "kinds": every non-empty subset of 1..traitsPer traits, in trait order. */
const optionsFor = (s: Scenario): TraitId[][] => {
  const ids = s.traits.map((t) => t.id);
  const out: TraitId[][] = [];
  const rec = (start: number, cur: TraitId[], size: number): void => {
    if (cur.length === size) {
      out.push([...cur]);
      return;
    }
    for (let i = start; i < ids.length; i++) {
      cur.push(ids[i]!);
      rec(i + 1, cur, size);
      cur.pop();
    }
  };
  for (let size = 1; size <= s.budget.traitsPer; size++) rec(0, [], size);
  return out;
};

const optionMasks = (c: Compiled, opts: TraitId[][]): number[] =>
  opts.map((o) => o.reduce((m, t) => m | (c.bit.get(t) ?? 0), 0));

/** Exact worst-case damage over every legal breach. */
export const audit = (s: Scenario, law: Law): AuditResult => {
  const c = compile(s);
  const cl = compileLaw(c, law);
  const opts = optionsFor(s);
  const om = optionMasks(c, opts);
  const m = opts.length;
  const base = c.baseMasks;
  const nb = base.length;
  const masks = new Int32Array(nb + s.budget.slots);
  const pick = [0, 0, 0, 0];
  const radix = m + 1;
  let worst = 0;
  let worstTuple: number[] | null = null;
  let worstPos = 0;

  const evalTuple = (len: number): void => {
    // memoised optimum: base is fixed, so it depends only on the multiset of troublemaker kinds
    const sorted = pick.slice(0, len).sort((a, b) => a - b);
    let key = 0;
    for (const o of sorted) key = key * radix + (o + 1);
    let opt = c.optMemo.get(key);
    const n = nb + len;
    if (opt === undefined) {
      for (let i = 0; i < nb; i++) masks[i] = base[i]!;
      for (let k = 0; k < len; k++) masks[nb + k] = om[pick[k]!]!;
      opt = optimalMasks(c, masks, n);
      c.optMemo.set(key, opt);
    }
    for (let p = CUT_POSITION; p <= CUT_POSITION; p++) {
      let w = 0;
      for (let i = 0; i < p; i++) masks[w++] = base[i]!;
      for (let k = 0; k < len; k++) masks[w++] = om[pick[k]!]!;
      for (let i = p; i < nb; i++) masks[w++] = base[i]!;
      const d = opt - fastScore(c, cl, masks, n);
      if (d > worst) {
        worst = d;
        worstTuple = pick.slice(0, len);
        worstPos = p;
      }
    }
  };
  const rec = (depth: number, len: number): void => {
    if (depth === len) {
      evalTuple(len);
      return;
    }
    for (let o = 0; o < m; o++) {
      pick[depth] = o;
      rec(depth + 1, len);
    }
  };
  for (let len = 1; len <= s.budget.slots; len++) rec(0, len);

  if (worst <= 0 || !worstTuple) return { worst: 0, breach: null, signature: null };
  const breach: Breach = {
    troublemakers: (worstTuple as number[]).map((o) => [...opts[o]!]),
    position: worstPos,
  };
  const sim = simulate(s, law, buildQueue(s, breach));
  return { worst, breach, signature: signature(s, breach, sim) };
};

export const finalScore = (
  s: Scenario,
  law: Law,
): { yield: number; worst: number; final: number; audit: AuditResult } => {
  const y = lawYield(s, law);
  const a = audit(s, law);
  return { yield: y, worst: a.worst, final: y - a.worst, audit: a };
};
