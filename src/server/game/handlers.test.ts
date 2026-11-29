import { describe, expect, it } from 'vitest';
import { MemoryStore } from '../kit/store';
import { dayStart } from '../../shared/day';
import { scenarioForDay } from '../../shared/scenarios/today';
import { audit, houseLaws } from '../../shared/engine';
import { WORDS } from '../../shared/scenarios/words';
import type { Law } from '../../shared/types';
import { K } from './keys';
import {
  HttpError,
  getCase,
  getCourt,
  getDeck,
  getInline,
  postBreach,
  postName,
  postSign,
  type Ctx,
} from './handlers';

const DAY = 3;
const NOW = dayStart(DAY) + 3600_000;
const s = scenarioForDay(DAY);

const mk = (store: MemoryStore, who: string | null, now = NOW): Ctx => ({
  store,
  now,
  uid: who ? `t2_${who}` : null,
  username: who,
  snoovatar: null,
  postDay: null,
  postUrl: (id) => `https://reddit.test/${id}`,
});

const weakLaw: Law = houseLaws(s)[0]!;
const weakBreach = audit(s, weakLaw).breach!;

describe('handlers', () => {
  it('logged-out inline works and sign requires login', async () => {
    const st = new MemoryStore();
    const r = await getInline(mk(st, null));
    expect(r.me).toBeNull();
    expect(r.isToday).toBe(true);
    await expect(postSign(mk(st, null), weakLaw)).rejects.toBeInstanceOf(HttpError);
  });

  it('sign is once per day, hides final, sets streak', async () => {
    const st = new MemoryStore();
    const a = await postSign(mk(st, 'ana'), weakLaw);
    expect(a.myLaw.final).toBeNull();
    expect(a.streak).toBe(1);
    const again = await postSign(mk(st, 'ana'), { clauses: [], fallback: 'arrival' });
    expect(again.myLaw.law).toEqual(weakLaw);
    expect((await getInline(mk(st, 'ana'))).counts.laws).toBe(1);
  });

  it('deck: house only before signing; excludes own law after', async () => {
    const st = new MemoryStore();
    await postSign(mk(st, 'ana'), weakLaw);
    expect((await getDeck(mk(st, 'kit'))).laws.every((l) => l.owner === null)).toBe(true);
    await postSign(mk(st, 'kit'), weakLaw);
    const deck = await getDeck(mk(st, 'kit'));
    expect(deck.laws.map((l) => l.id)).toContain('t2_ana');
    expect(deck.laws.map((l) => l.id)).not.toContain('t2_kit');
    expect(deck.laws.length).toBe(4); // 1 player + 3 house
  });

  it('breach: loophole → known, points once per law, subpoena cap, naming', async () => {
    const st = new MemoryStore();
    await postSign(mk(st, 'ana'), weakLaw);
    await postSign(mk(st, 'kit'), weakLaw);
    await postSign(mk(st, 'bo'), weakLaw);

    await expect(postBreach(mk(st, 'ana'), 't2_ana', weakBreach)).rejects.toBeInstanceOf(HttpError);

    const first = await postBreach(mk(st, 'kit'), 't2_ana', weakBreach);
    expect(first.result).toBe('loophole');
    expect(first.pointsGained).toBe(first.damage + 25);

    const repeat = await postBreach(mk(st, 'kit'), 't2_ana', weakBreach);
    expect(repeat.result).toBe('known');
    expect(repeat.pointsGained).toBe(0);

    const w = WORDS[s.skin];
    const named = await postName(mk(st, 'kit'), first.signature!, w.adjectives[0]!, w.nouns[0]!);
    expect(named.name).toBe(`The ${w.adjectives[0]} ${w.nouns[0]}`);
    await expect(postName(mk(st, 'bo'), first.signature!, w.adjectives[0]!, w.nouns[0]!)).rejects.toBeInstanceOf(HttpError);

    const other = await postBreach(mk(st, 'bo'), 't2_ana', weakBreach);
    expect(other.result).toBe('known');
    expect(other.precedent?.name).toBe(named.name);

    for (let i = 0; i < 3; i++) await postBreach(mk(st, 'kit'), 'house:0', weakBreach);
    await expect(postBreach(mk(st, 'kit'), 'house:0', weakBreach)).rejects.toThrow('Out of subpoenas.');

    const caseR = await getCase(mk(st, 'ana'));
    expect(caseR.me?.breachesOnMyLaw).toBe(3);
  });

  it('court hides makers today, reveals verdict next day; streak continues', async () => {
    const st = new MemoryStore();
    await postSign(mk(st, 'ana'), weakLaw);
    await postBreach(mk(st, 'kit'), 'house:1', weakBreach);
    const todayCourt = await getCourt(mk(st, 'ana'), null);
    expect(todayCourt.closed).toBe(false);
    expect(todayCourt.verdict).toBeNull();
    expect(todayCourt.myLaw?.final).toBeNull();

    const tomorrow = NOW + 86_400_000;
    const past = await getCourt(mk(st, 'ana', tomorrow), DAY);
    expect(past.closed).toBe(true);
    expect(past.verdict?.myRank).toBe(1);
    expect(past.verdict?.makers[0]?.username).toBe('ana');
    expect(past.myLaw?.final).not.toBeNull();

    const next = await postSign(mk(st, 'ana', tomorrow), houseLaws(scenarioForDay(DAY + 1))[0]!);
    expect(next.streak).toBe(2);
    const afterGap = await postSign(mk(st, 'ana', tomorrow + 2 * 86_400_000), houseLaws(scenarioForDay(DAY + 3))[0]!);
    expect(afterGap.streak).toBe(1);
  });

  it('past post: inline shows verdict, writes rejected', async () => {
    const st = new MemoryStore();
    await postSign(mk(st, 'ana'), weakLaw);
    await st.hSet(K.case(DAY + 1), { postId: 't3_new' });
    const ctx = { ...mk(st, 'ana', NOW + 86_400_000), postDay: DAY };
    const inl = await getInline(ctx);
    expect(inl.isToday).toBe(false);
    expect(inl.verdict?.topMaker?.username).toBe('ana');
    expect((await getCase(ctx)).todayPostUrl).toBe('https://reddit.test/t3_new');
    await expect(postSign(ctx, weakLaw)).rejects.toThrow('Case closed.');
  });

  it('court works on an empty day and for a player with no cheats against them', async () => {
    const st = new MemoryStore();
    const empty = await getCourt(mk(st, 'ana'), null);
    expect(empty.precedents).toEqual([]);
    await postSign(mk(st, 'ana'), weakLaw);
    const signedNoCheats = await getCourt(mk(st, 'ana'), null);
    expect(signedNoCheats.breachesOnMine).toEqual([]);
    const closed = await getCourt(mk(st, 'ana', NOW + 86_400_000), DAY);
    expect(closed.verdict?.myRank).toBe(1);
  });
});
