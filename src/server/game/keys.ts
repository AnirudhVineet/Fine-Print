/** Redis key layout (SPEC §6). Hashes + sorted sets only. */

/**
 * Season prefix. Devvit Redis can't list or bulk-delete keys, so a full reset = bump this.
 * s1 = launch season (started 2026-11-29, Case Nº 1). Old keys become unreachable.
 */
export const SEASON = 's1';
const P = `${SEASON}:`;
export const K = {
  cfgOffset: `${P}cfg:dayOffset`, // dev-only day offset (string int)
  case: (d: number) => `${P}case:${d}`, // hash postId, scenarioId, lawCount, breachCount
  law: (d: number, uid: string) => `${P}law:${d}:${uid}`, // hash law, username, snoovatar, yield, final, worst, breaches
  lawsByBreaches: (d: number) => `${P}laws:${d}:byBreaches`, // zset uid → breaches
  houseBreaches: (d: number) => `${P}house:${d}:breaches`, // hash idx → count
  breachesOn: (d: number, uid: string) => `${P}breach:${d}:${uid}`, // zset hunter → best damage vs uid's law
  breachInputs: (d: number, uid: string) => `${P}breachin:${d}:${uid}`, // hash hunter → {hunter, breach}
  hunt: (d: number, hunter: string) => `${P}hunt:${d}:${hunter}`, // zset targetId → hunter's best damage
  sig: (d: number) => `${P}sig:${d}`, // hash signature → {finder, finderId, example, firstDamage}
  sigName: (d: number) => `${P}signame:${d}`, // hash signature → name
  sigsByTime: (d: number) => `${P}sigs:${d}:byTime`, // zset signature → ts
  lbMakers: (d: number) => `${P}lb:makers:${d}`, // zset uid → final (hidden until closed)
  lbHunters: (d: number) => `${P}lb:hunters:${d}`, // zset uid → points
  user: (uid: string) => `${P}user:${uid}`, // hash name, streak, lastSignDay, onboarded, bestRank, named, titles
  userDay: (d: number, uid: string) => `${P}userday:${d}:${uid}`, // hash subpoenasUsed
};
