import type { Breach, Claimant, Law, Placement, Scenario, SimResult, TraceStep } from '../types';
import { compile, compileLaw, maskOf, type Compiled, type CompiledLaw } from './compile';

const FALLBACKS = ['arrival', 'reverseArrival'];
const ACTIONS = ['first', 'special', 'last', 'turnAway'];

export const validateLaw = (s: Scenario, law: Law): string | null => {
  if (!law || !Array.isArray(law.clauses)) return 'malformed law';
  if (law.clauses.length > s.ink) return `too many clauses (max ${s.ink})`;
  const ids = new Set(s.traits.map((t) => t.id));
  const seen = new Set<string>();
  for (const c of law.clauses) {
    if (!ids.has(c.if)) return `unknown trait ${String(c.if)}`;
    if (!ACTIONS.includes(c.then)) return `unknown action ${String(c.then)}`;
    if (seen.has(c.if)) return `duplicate trait ${c.if}`;
    seen.add(c.if);
  }
  if (!FALLBACKS.includes(law.fallback)) return 'invalid fallback';
  return null;
};

export const validateBreach = (s: Scenario, b: Breach): string | null => {
  if (!b || !Array.isArray(b.troublemakers)) return 'malformed breach';
  const n = b.troublemakers.length;
  if (n < 1 || n > s.budget.slots) return `need 1..${s.budget.slots} troublemakers`;
  const ids = new Set(s.traits.map((t) => t.id));
  for (const tm of b.troublemakers) {
    if (!Array.isArray(tm) || tm.length < 1 || tm.length > s.budget.traitsPer) {
      return `each troublemaker needs 1..${s.budget.traitsPer} traits`;
    }
    const seen = new Set<string>();
    for (const t of tm) {
      if (!ids.has(t)) return `unknown trait ${String(t)}`;
      if (seen.has(t)) return 'duplicate trait on troublemaker';
      seen.add(t);
    }
  }
  if (!Number.isInteger(b.position) || b.position < 0 || b.position > s.baseQueue.length) {
    return 'position out of range';
  }
  return null;
};

export const buildQueue = (s: Scenario, b?: Breach): Claimant[] => {
  const base = s.baseQueue.map((q) => ({ id: q.id, traits: [...q.traits], arrival: 0 }) as Claimant);
  let out: Claimant[];
  if (!b) out = base;
  else {
    const tms: Claimant[] = b.troublemakers.map((t, i) => ({
      id: `t${i}`,
      traits: [...t],
      arrival: 0,
      troublemaker: true,
    }));
    out = [...base.slice(0, b.position), ...tms, ...base.slice(b.position)];
  }
  return out.map((q, i) => ({ ...q, arrival: i }));
};

// ───────── fast score-only simulation (no allocation in the hot path) ─────────

const sortBuf = new Int32Array(32);

/** Score a queue of trait masks (arrival order == array order). Must equal simulate().score. */
export const fastScore = (c: Compiled, law: CompiledLaw, masks: ArrayLike<number>, n: number): number => {
  const { cb, ca, rev } = law;
  const nc = cb.length;
  let score = 0;
  let hasMand = false;
  let m = 0; // count in ordered list
  for (let i = 0; i < n; i++) {
    const mk = masks[i]!;
    if (mk & c.mandBit) hasMand = true;
    let r = -1;
    for (let k = 0; k < nc; k++) {
      if (mk & cb[k]!) {
        r = k;
        break;
      }
    }
    let key: number;
    if (r < 0) key = 1 * 4096 + (rev ? n - 1 - i : i);
    else {
      const a = ca[r]!;
      if (a === 3) {
        score -= c.pen[mk]!;
        continue;
      }
      key = (a === 2 ? 2 : 0) * 4096 + r * 64 + i;
    }
    // insertion sort packed (key<<5 | i)
    const v = key * 32 + i;
    let j = m++;
    while (j > 0 && sortBuf[j - 1]! > v) {
      sortBuf[j] = sortBuf[j - 1]!;
      j--;
    }
    sortBuf[j] = v;
  }
  let normalLeft = c.normal;
  let specialFree = true;
  let specialMand = false;
  for (let p = 0; p < m; p++) {
    const i = sortBuf[p]! & 31;
    const mk = masks[i]!;
    const key = Math.floor(sortBuf[p]! / 32);
    const group = Math.floor(key / 4096);
    let isSpecialAct = false;
    if (group === 0) {
      const r = (key & 4095) >> 6;
      isSpecialAct = ca[r] === 1;
    }
    let took = 0; // 0 rejected,1 normal,2 special
    if (isSpecialAct) {
      if (specialFree) took = 2;
      else if (normalLeft > 0) took = 1;
    } else if (normalLeft > 0) took = 1;
    else if (specialFree) took = 2;
    if (took === 1) normalLeft--;
    else if (took === 2) {
      specialFree = false;
      specialMand = (mk & c.mandBit) !== 0;
    }
    if (took) score += c.sv[mk]!;
    else score -= c.pen[mk]!;
  }
  if (hasMand && !specialMand) score -= c.mandPenalty;
  return score;
};

export const simulate = (s: Scenario, law: Law, queue: Claimant[]): SimResult => {
  const c = compile(s);
  const cl = compileLaw(c, law);
  const n = queue.length;
  const masks = queue.map((q) => maskOf(c, q.traits));
  const rule: number[] = masks.map((mk) => {
    for (let k = 0; k < cl.cb.length; k++) if (mk & cl.cb[k]!) return k;
    return -1;
  });
  const steps: TraceStep[] = [];
  const stepFor = (i: number, to: Placement, slot: number): TraceStep => {
    const r = rule[i]!;
    const mk = masks[i]!;
    return {
      claimantId: queue[i]!.id,
      rule: r,
      action: r < 0 ? 'fallback' : law.clauses[r]!.then,
      to,
      slot,
      delta: to === 'rejected' ? -c.pen[mk]! : c.sv[mk]!,
    };
  };
  let rejected = 0;
  let served = 0;
  const ordered: { i: number; g: number; k: number }[] = [];
  for (let i = 0; i < n; i++) {
    const r = rule[i]!;
    const act = r < 0 ? -1 : cl.ca[r]!;
    if (act === 3) {
      const st = stepFor(i, 'rejected', -1);
      steps.push(st);
      rejected += st.delta;
    } else if (act === -1) ordered.push({ i, g: 1, k: cl.rev ? n - 1 - i : i });
    else ordered.push({ i, g: act === 2 ? 2 : 0, k: r * 64 + i });
  }
  ordered.sort((a, b) => a.g - b.g || a.k - b.k);
  let normalLeft = c.normal;
  let nextNormal = 0;
  let specialFree = true;
  let specialMand = false;
  for (const { i } of ordered) {
    const r = rule[i]!;
    const isSpecialAct = r >= 0 && cl.ca[r] === 1;
    let to: Placement = 'rejected';
    if (isSpecialAct) {
      if (specialFree) to = 'special';
      else if (normalLeft > 0) to = 'normal';
    } else if (normalLeft > 0) to = 'normal';
    else if (specialFree) to = 'special';
    let slot = -1;
    if (to === 'normal') {
      normalLeft--;
      slot = nextNormal++;
    } else if (to === 'special') {
      specialFree = false;
      slot = 0;
      specialMand = (masks[i]! & c.mandBit) !== 0;
    }
    const st = stepFor(i, to, slot);
    steps.push(st);
    if (to === 'rejected') rejected += st.delta;
    else served += st.delta;
  }
  const hasMand = masks.some((mk) => (mk & c.mandBit) !== 0);
  const lawsuit = hasMand && !specialMand;
  const lawsuitPts = lawsuit ? -c.mandPenalty : 0;
  return {
    queue,
    steps,
    lawsuit,
    breakdown: { served, rejected, lawsuit: lawsuitPts },
    score: served + rejected + lawsuitPts,
  };
};
