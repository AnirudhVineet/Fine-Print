/** Redis key layout (SPEC §6). Hashes + sorted sets only. */
export const K = {
  cfgOffset: 'cfg:dayOffset', // dev-only day offset (string int)
  case: (d: number) => `case:${d}`, // hash postId, scenarioId, lawCount, breachCount
  law: (d: number, uid: string) => `law:${d}:${uid}`, // hash law, username, snoovatar, yield, final, worst, breaches
  lawsByBreaches: (d: number) => `laws:${d}:byBreaches`, // zset uid → breaches
  houseBreaches: (d: number) => `house:${d}:breaches`, // hash idx → count
  breachesOn: (d: number, uid: string) => `breach:${d}:${uid}`, // zset hunter → best damage vs uid's law
  breachInputs: (d: number, uid: string) => `breachin:${d}:${uid}`, // hash hunter → {hunter, breach}
  hunt: (d: number, hunter: string) => `hunt:${d}:${hunter}`, // zset targetId → hunter's best damage
  sig: (d: number) => `sig:${d}`, // hash signature → {finder, finderId, example, firstDamage}
  sigName: (d: number) => `signame:${d}`, // hash signature → name
  sigsByTime: (d: number) => `sigs:${d}:byTime`, // zset signature → ts
  lbMakers: (d: number) => `lb:makers:${d}`, // zset uid → final (hidden until closed)
  lbHunters: (d: number) => `lb:hunters:${d}`, // zset uid → points
  user: (uid: string) => `user:${uid}`, // hash name, streak, lastSignDay, onboarded, bestRank, named, titles
  userDay: (d: number, uid: string) => `userday:${d}:${uid}`, // hash subpoenasUsed
};
