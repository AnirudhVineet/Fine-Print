/**
 * Minimal Redis surface used by the game. Devvit's `redis` satisfies it structurally;
 * `MemoryStore` implements it for tests. Reusable across games.
 */
export type ZMember = { member: string; score: number };
export type RangeOpts = { by: 'rank' | 'score'; reverse?: boolean };

export type Store = {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<unknown>;
  incrBy(key: string, value: number): Promise<number>;
  hGet(key: string, field: string): Promise<string | undefined>;
  hMGet(key: string, fields: string[]): Promise<(string | null)[]>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hSet(key: string, fv: { [field: string]: string }): Promise<number>;
  hSetNX(key: string, field: string, value: string): Promise<number>;
  hIncrBy(key: string, field: string, value: number): Promise<number>;
  zAdd(key: string, ...members: ZMember[]): Promise<number>;
  zIncrBy(key: string, member: string, value: number): Promise<number>;
  zScore(key: string, member: string): Promise<number | undefined>;
  zCard(key: string): Promise<number>;
  zRange(key: string, start: number, stop: number, opts?: RangeOpts): Promise<ZMember[]>;
};

/** In-memory fake (tests + local reasoning). Sorted sets order by score then member, like Redis. */
export class MemoryStore implements Store {
  strings = new Map<string, string>();
  hashes = new Map<string, Map<string, string>>();
  zsets = new Map<string, Map<string, number>>();

  private h(key: string) {
    let m = this.hashes.get(key);
    if (!m) this.hashes.set(key, (m = new Map()));
    return m;
  }
  private z(key: string) {
    let m = this.zsets.get(key);
    if (!m) this.zsets.set(key, (m = new Map()));
    return m;
  }
  async get(key: string) {
    return this.strings.get(key);
  }
  async set(key: string, value: string) {
    this.strings.set(key, value);
    return 'OK';
  }
  async incrBy(key: string, value: number) {
    const n = Number(this.strings.get(key) ?? 0) + value;
    this.strings.set(key, String(n));
    return n;
  }
  async hGet(key: string, field: string) {
    return this.hashes.get(key)?.get(field);
  }
  async hMGet(key: string, fields: string[]) {
    // Mirror real Redis: HMGET with no fields is an error.
    if (fields.length === 0) throw new Error('3 INVALID_ARGUMENT: HMGET requires at least one field');
    return fields.map((f) => this.hashes.get(key)?.get(f) ?? null);
  }
  async hGetAll(key: string) {
    return Object.fromEntries(this.hashes.get(key) ?? []);
  }
  async hSet(key: string, fv: { [field: string]: string }) {
    const m = this.h(key);
    let added = 0;
    for (const [f, v] of Object.entries(fv)) {
      if (!m.has(f)) added++;
      m.set(f, v);
    }
    return added;
  }
  async hSetNX(key: string, field: string, value: string) {
    const m = this.h(key);
    if (m.has(field)) return 0;
    m.set(field, value);
    return 1;
  }
  async hIncrBy(key: string, field: string, value: number) {
    const m = this.h(key);
    const n = Number(m.get(field) ?? 0) + value;
    m.set(field, String(n));
    return n;
  }
  async zAdd(key: string, ...members: ZMember[]) {
    const m = this.z(key);
    let added = 0;
    for (const { member, score } of members) {
      if (!m.has(member)) added++;
      m.set(member, score);
    }
    return added;
  }
  async zIncrBy(key: string, member: string, value: number) {
    const m = this.z(key);
    const n = (m.get(member) ?? 0) + value;
    m.set(member, n);
    return n;
  }
  async zScore(key: string, member: string) {
    return this.zsets.get(key)?.get(member);
  }
  async zCard(key: string) {
    return this.zsets.get(key)?.size ?? 0;
  }
  async zRange(key: string, start: number, stop: number, opts?: RangeOpts) {
    const all = [...(this.zsets.get(key) ?? [])]
      .map(([member, score]) => ({ member, score }))
      .sort((a, b) => a.score - b.score || (a.member < b.member ? -1 : a.member > b.member ? 1 : 0));
    if (opts?.reverse) all.reverse();
    const end = stop < 0 ? all.length + stop : stop;
    return all.slice(start, end + 1);
  }
}

/** HMGET that tolerates an empty field list (real Redis rejects it). */
export const hMGetSafe = async (store: Store, key: string, fields: string[]): Promise<(string | null)[]> =>
  fields.length === 0 ? [] : store.hMGet(key, fields);

/** Top-N leaderboard rows (rank 1-based, highest score first). */
export const topN = async (store: Store, key: string, n: number) =>
  (await store.zRange(key, 0, n - 1, { by: 'rank', reverse: true })).map((r, i) => ({
    rank: i + 1,
    member: r.member,
    score: r.score,
  }));

/** 1-based rank by highest score, or null. O(N) via range — fine for a few thousand players. */
export const rankOf = async (store: Store, key: string, member: string): Promise<number | null> => {
  const score = await store.zScore(key, member);
  if (score === undefined) return null;
  const all = await store.zRange(key, 0, -1, { by: 'rank', reverse: true });
  const i = all.findIndex((r) => r.member === member);
  return i < 0 ? null : i + 1;
};

/** Consecutive-day streak. Returns the streak to store after an action on `day`. */
export const nextStreak = (lastDay: number | null, streak: number, day: number): number =>
  lastDay === day ? streak : lastDay === day - 1 ? streak + 1 : 1;

/** Streak to display today (0 if a day was missed). */
export const liveStreak = (lastDay: number | null, streak: number, today: number): number =>
  lastDay !== null && lastDay >= today - 1 ? streak : 0;
