import type { Claimant, Scenario } from '../types';
import { compile, maskOf, type Compiled } from './compile';

/** Fast exact solver. Pick who holds the special resource (nobody / any claimant), then the
 *  best `normal` positive-gain claimants from the rest. Gain = served value + reject penalty avoided. */
export const optimalMasks = (c: Compiled, masks: ArrayLike<number>, n: number): number => {
  let base = 0;
  let hasMand = false;
  const gains: number[] = [];
  for (let i = 0; i < n; i++) {
    const mk = masks[i]!;
    base -= c.pen[mk]!;
    if (mk & c.mandBit) hasMand = true;
    gains.push(c.sv[mk]! + c.pen[mk]!);
  }
  const order = gains.map((_, i) => i).sort((a, b) => gains[b]! - gains[a]!);
  const topN = (skip: number): number => {
    let sum = 0;
    let taken = 0;
    for (const i of order) {
      if (taken >= c.normal) break;
      if (i === skip) continue;
      const g = gains[i]!;
      if (g <= 0) break;
      sum += g;
      taken++;
    }
    return sum;
  };
  // nobody holds special
  let best = topN(-1) - (hasMand ? c.mandPenalty : 0);
  for (let h = 0; h < n; h++) {
    const holderMand = (masks[h]! & c.mandBit) !== 0;
    const v = gains[h]! + topN(h) - (hasMand && !holderMand ? c.mandPenalty : 0);
    if (v > best) best = v;
  }
  return base + best;
};

export const optimal = (s: Scenario, queue: Claimant[]): number => {
  const c = compile(s);
  return optimalMasks(
    c,
    queue.map((q) => maskOf(c, q.traits)),
    queue.length,
  );
};

/** Exhaustive reference: every assignment of {rejected, normal, special} within capacity. */
export const optimalBrute = (s: Scenario, queue: Claimant[]): number => {
  const c = compile(s);
  const masks = queue.map((q) => maskOf(c, q.traits));
  const n = masks.length;
  const hasMand = masks.some((m) => m & c.mandBit);
  let best = -Infinity;
  const rec = (i: number, normalLeft: number, specialFree: boolean, specialMand: boolean, acc: number): void => {
    if (i === n) {
      const total = acc - (hasMand && !specialMand ? c.mandPenalty : 0);
      if (total > best) best = total;
      return;
    }
    const mk = masks[i]!;
    rec(i + 1, normalLeft, specialFree, specialMand, acc - c.pen[mk]!);
    if (normalLeft > 0) rec(i + 1, normalLeft - 1, specialFree, specialMand, acc + c.sv[mk]!);
    if (specialFree) rec(i + 1, normalLeft, false, (mk & c.mandBit) !== 0, acc + c.sv[mk]!);
  };
  rec(0, c.normal, true, false, 0);
  return best;
};
