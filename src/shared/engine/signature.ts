import type { Breach, Scenario, SimResult } from '../types';

const fnv1a = (str: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
};

/** Order-invariant fingerprint of a loophole: troublemaker trait sets + what it cost. */
export const signature = (s: Scenario, b: Breach, sim: SimResult): string => {
  const tms = b.troublemakers.map((t) => [...t].sort().join('+')).sort();
  const claimants = new Map(sim.queue.map((q) => [q.id, q]));
  const causes = new Set<string>();
  for (const st of sim.steps) {
    if (st.to !== 'rejected') continue;
    const q = claimants.get(st.claimantId);
    if (!q) continue;
    let pen = 0;
    for (const t of q.traits) pen += s.values.turnAwayPenalty[t] ?? 0;
    if (pen > 0) for (const t of q.traits) causes.add(t);
  }
  const key = `${tms.join(',')}|${sim.lawsuit ? 'L' : '-'}|${[...causes].sort().join(',')}`;
  return fnv1a(key);
};
