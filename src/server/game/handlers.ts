/** Pure-ish game handlers: (Ctx, input) → response. No Devvit imports; tested with MemoryStore. */
import type {
  Breach,
  BreachResponse,
  CaseResponse,
  CourtResponse,
  DeckResponse,
  InlineResponse,
  Law,
  LawCard,
  MeSummary,
  NameResponse,
  Precedent,
  Scenario,
  SignResponse,
} from '../../shared/types';
import { DECK_SIZE, FIRST_FINDER_BONUS, SUBPOENAS_PER_DAY } from '../../shared/types';
import { caseNumber, dayIndex, msUntilRollover } from '../../shared/day';
import { scenarioForDay } from '../../shared/scenarios/today';
import { WORDS } from '../../shared/scenarios/words';
import {
  damage,
  finalScore,
  houseLaws,
  lawYield,
  signature,
  validateBreach,
  validateLaw,
} from '../../shared/engine';
import { hMGetSafe, liveStreak, nextStreak, rankOf, topN, type Store } from '../kit/store';
import { K } from './keys';

export class HttpError extends Error {
  constructor(
    public status: 400 | 401 | 403 | 404 | 409,
    message: string
  ) {
    super(message);
  }
}

export type Ctx = {
  store: Store;
  now: number;
  uid: string | null;
  username: string | null;
  snoovatar: string | null;
  postDay: number | null; // from postData; null → today
  postUrl: (postId: string) => string;
};

// ───────────── helpers ─────────────

/** Today's day index, including the dev-only offset set via mod menu. */
export const today = async (ctx: Ctx): Promise<number> =>
  dayIndex(ctx.now) + Number((await ctx.store.get(K.cfgOffset)) ?? 0);

const viewDay = async (ctx: Ctx) => {
  const t = await today(ctx);
  const day = ctx.postDay ?? t;
  return { t, day, isToday: day === t, scenario: scenarioForDay(day) };
};

const requireUser = (ctx: Ctx): { uid: string; username: string } => {
  if (!ctx.uid || !ctx.username) throw new HttpError(401, 'Log in to sign.');
  return { uid: ctx.uid, username: ctx.username };
};

const int = (v: string | undefined | null, d = 0) => (v == null || v === '' ? d : Number(v));

const houseCard = (s: Scenario, i: number, breaches: number): LawCard => {
  const law = houseLaws(s)[i]!;
  return { id: `house:${i}`, owner: null, law, yield: lawYield(s, law), breaches, final: null };
};

const readLawCard = async (store: Store, day: number, uid: string, closed: boolean): Promise<LawCard | null> => {
  const h = await store.hGetAll(K.law(day, uid));
  if (!h.law) return null;
  return {
    id: uid,
    owner: { username: h.username ?? 'someone', snoovatar: h.snoovatar || null },
    law: JSON.parse(h.law) as Law,
    yield: int(h.yield),
    breaches: int(h.breaches),
    final: closed ? int(h.final) : null,
  };
};

const meSummary = async (ctx: Ctx, day: number, t: number): Promise<MeSummary | null> => {
  if (!ctx.uid || !ctx.username) return null;
  const [u, used, law] = await Promise.all([
    ctx.store.hGetAll(K.user(ctx.uid)),
    ctx.store.hGet(K.userDay(day, ctx.uid), 'subpoenasUsed'),
    ctx.store.hMGet(K.law(day, ctx.uid), ['law', 'breaches']),
  ]);
  return {
    username: ctx.username,
    signed: !!law[0],
    breachesOnMyLaw: int(law[1]),
    subpoenasLeft: Math.max(0, SUBPOENAS_PER_DAY - int(used)),
    streak: liveStreak(u.lastSignDay ? int(u.lastSignDay) : null, int(u.streak), t),
    onboarded: u.onboarded === '1',
  };
};

const todayPostUrl = async (ctx: Ctx, t: number) => {
  const id = await ctx.store.hGet(K.case(t), 'postId');
  return id ? ctx.postUrl(id) : null;
};

const precedentName = async (store: Store, day: number, sig: string) => (await store.hGet(K.sigName(day), sig)) ?? null;

// ───────────── endpoints ─────────────

export const getInline = async (ctx: Ctx): Promise<InlineResponse> => {
  const { t, day, isToday, scenario } = await viewDay(ctx);
  const [c, me] = await Promise.all([ctx.store.hGetAll(K.case(day)), meSummary(ctx, day, t)]);
  let verdict: InlineResponse['verdict'] = null;
  if (!isToday) {
    const [top, firstSig, total] = await Promise.all([
      topN(ctx.store, K.lbMakers(day), 1),
      ctx.store.zRange(K.sigsByTime(day), 0, 0, { by: 'rank' }),
      ctx.store.zCard(K.lbMakers(day)),
    ]);
    let topMaker = null;
    if (top[0]) {
      const name = await ctx.store.hGet(K.law(day, top[0].member), 'username');
      topMaker = { username: name ?? 'someone', final: top[0].score };
    }
    let precedent = null;
    if (firstSig[0]) {
      const sig = firstSig[0].member;
      const raw = await ctx.store.hGet(K.sig(day), sig);
      const name = await precedentName(ctx.store, day, sig);
      if (raw && name) precedent = { name, finder: (JSON.parse(raw) as { finder: string }).finder };
    }
    verdict = {
      topMaker,
      precedent,
      myRank: ctx.uid ? await rankOf(ctx.store, K.lbMakers(day), ctx.uid) : null,
      total,
    };
  }
  return {
    day,
    caseNo: caseNumber(day),
    scenarioId: scenario.id,
    isToday,
    msToRollover: msUntilRollover(ctx.now),
    counts: { laws: int(c.lawCount), breaches: int(c.breachCount) },
    me,
    verdict,
  };
};

export const getCase = async (ctx: Ctx): Promise<CaseResponse> => {
  const { t, day, isToday, scenario } = await viewDay(ctx);
  const [me, myLaw, hp, url] = await Promise.all([
    meSummary(ctx, day, t),
    ctx.uid ? readLawCard(ctx.store, day, ctx.uid, !isToday) : null,
    ctx.uid ? ctx.store.zScore(K.lbHunters(day), ctx.uid) : undefined,
    isToday ? null : todayPostUrl(ctx, t),
  ]);
  return {
    day,
    caseNo: caseNumber(day),
    scenarioId: scenario.id,
    isToday,
    todayPostUrl: url,
    msToRollover: msUntilRollover(ctx.now),
    me,
    myLaw,
    hunterPoints: hp ?? 0,
  };
};

export const postOnboarded = async (ctx: Ctx) => {
  const { uid } = requireUser(ctx);
  await ctx.store.hSet(K.user(uid), { onboarded: '1' });
  return { ok: true as const };
};

export const postSign = async (ctx: Ctx, law: Law): Promise<SignResponse> => {
  const { uid, username } = requireUser(ctx);
  const { t, day, isToday, scenario } = await viewDay(ctx);
  if (!isToday) throw new HttpError(409, 'Case closed.');
  const bad = validateLaw(scenario, law);
  if (bad) throw new HttpError(400, bad);

  const userKey = K.user(uid);
  const lawKey = K.law(day, uid);
  // Atomic one-law-per-user-per-day: whoever sets `law` first wins.
  const won = await ctx.store.hSetNX(lawKey, 'law', JSON.stringify(law));
  if (!won) {
    const existing = await readLawCard(ctx.store, day, uid, false);
    const u = await ctx.store.hGetAll(userKey);
    return { myLaw: existing!, streak: liveStreak(int(u.lastSignDay, -9), int(u.streak), t) };
  }
  const f = finalScore(scenario, law);
  await ctx.store.hSet(lawKey, {
    username,
    snoovatar: ctx.snoovatar ?? '',
    yield: String(f.yield),
    final: String(f.final),
    worst: JSON.stringify(f.audit.breach),
    breaches: '0',
    clauses: String(law.clauses.length),
    createdAt: String(ctx.now),
  });
  // Tiebreak fewer clauses: final*10 + (10 − clauses) keeps ordering by final first.
  await Promise.all([
    ctx.store.zAdd(K.lbMakers(day), { member: uid, score: f.final }),
    ctx.store.zAdd(K.lawsByBreaches(day), { member: uid, score: 0 }),
    ctx.store.hIncrBy(K.case(day), 'lawCount', 1),
  ]);
  const u = await ctx.store.hGetAll(userKey);
  const streak = nextStreak(u.lastSignDay ? int(u.lastSignDay) : null, int(u.streak), day);
  await ctx.store.hSet(userKey, { streak: String(streak), lastSignDay: String(day), name: username });
  return { myLaw: (await readLawCard(ctx.store, day, uid, false))!, streak };
};

export const getDeck = async (ctx: Ctx): Promise<DeckResponse> => {
  const { day, isToday, scenario } = await viewDay(ctx);
  const houseBreaches = await ctx.store.hGetAll(K.houseBreaches(day));
  const houses = [0, 1, 2].map((i) => houseCard(scenario, i, int(houseBreaches[String(i)])));
  if (!isToday) return { laws: houses };
  const signed = ctx.uid ? !!(await ctx.store.hGet(K.law(day, ctx.uid), 'law')) : false;
  const cards: LawCard[] = [];
  if (signed) {
    const fewest = await ctx.store.zRange(K.lawsByBreaches(day), 0, DECK_SIZE + 10, { by: 'rank' });
    const ids = fewest.map((r) => r.member).filter((id) => id !== ctx.uid);
    // Light shuffle among equal-breach laws so everyone doesn't hit the same law.
    const seed = [...(ctx.uid ?? '')].reduce((a, c) => a + c.charCodeAt(0), 0);
    ids.sort((a, b) => ((a.charCodeAt(a.length - 1) + seed) % 7) - ((b.charCodeAt(b.length - 1) + seed) % 7));
    for (const id of ids.slice(0, DECK_SIZE)) {
      const card = await readLawCard(ctx.store, day, id, false);
      if (card) cards.push(card);
    }
  }
  for (const h of houses) if (cards.length < DECK_SIZE) cards.push(h);
  return { laws: cards };
};

export const postBreach = async (ctx: Ctx, targetId: string, breach: Breach): Promise<BreachResponse> => {
  const { uid, username } = requireUser(ctx);
  const { day, isToday, scenario } = await viewDay(ctx);
  if (!isToday) throw new HttpError(409, 'Case closed.');
  const bad = validateBreach(scenario, breach);
  if (bad) throw new HttpError(400, bad);

  const houseMatch = /^house:([0-2])$/.exec(targetId);
  let law: Law;
  if (houseMatch) {
    law = houseLaws(scenario)[Number(houseMatch[1])]!;
  } else {
    if (targetId === uid) throw new HttpError(403, 'Cannot breach your own law.');
    if (!(await ctx.store.hGet(K.law(day, uid), 'law'))) throw new HttpError(403, 'Sign your law first.');
    const raw = await ctx.store.hGet(K.law(day, targetId), 'law');
    if (!raw) throw new HttpError(404, 'No such law.');
    law = JSON.parse(raw) as Law;
  }

  const udKey = K.userDay(day, uid);
  const used = await ctx.store.hIncrBy(udKey, 'subpoenasUsed', 1);
  if (used > SUBPOENAS_PER_DAY) {
    await ctx.store.hIncrBy(udKey, 'subpoenasUsed', -1);
    throw new HttpError(409, 'Out of subpoenas.');
  }
  const subpoenasLeft = SUBPOENAS_PER_DAY - used;
  const hpNow = async () => (await ctx.store.zScore(K.lbHunters(day), uid)) ?? 0;

  const r = damage(scenario, law, breach);
  if (r.damage <= 0) {
    return { result: 'overruled', damage: 0, pointsGained: 0, signature: null, precedent: null, subpoenasLeft, hunterPoints: await hpNow() };
  }

  const sig = signature(scenario, breach, r.sim);
  const first = await ctx.store.hSetNX(
    K.sig(day),
    sig,
    JSON.stringify({ finder: username, finderId: uid, example: breach, firstDamage: r.damage })
  );
  if (first) await ctx.store.zAdd(K.sigsByTime(day), { member: sig, score: ctx.now });

  // Hunter points: best damage per law (counted once per law) + first-finder bonus.
  const prevBest = (await ctx.store.zScore(K.hunt(day, uid), targetId)) ?? 0;
  const improve = Math.max(0, r.damage - prevBest);
  if (improve > 0) await ctx.store.zAdd(K.hunt(day, uid), { member: targetId, score: r.damage });
  const gained = improve + (first ? FIRST_FINDER_BONUS : 0);
  const hunterPoints = gained > 0 ? await ctx.store.zIncrBy(K.lbHunters(day), uid, gained) : await hpNow();

  // Record against the target.
  await ctx.store.hIncrBy(K.case(day), 'breachCount', 1);
  if (houseMatch) {
    await ctx.store.hIncrBy(K.houseBreaches(day), houseMatch[1]!, 1);
  } else {
    await Promise.all([
      ctx.store.hIncrBy(K.law(day, targetId), 'breaches', 1),
      ctx.store.zIncrBy(K.lawsByBreaches(day), targetId, 1),
    ]);
    if (improve > 0) {
      await ctx.store.zAdd(K.breachesOn(day, targetId), { member: uid, score: r.damage });
      await ctx.store.hSet(K.breachInputs(day, targetId), { [uid]: JSON.stringify({ hunter: username, breach }) });
    }
  }

  let precedent: BreachResponse['precedent'] = null;
  if (!first) {
    const raw = await ctx.store.hGet(K.sig(day), sig);
    const finder = raw ? (JSON.parse(raw) as { finder: string }).finder : 'someone';
    precedent = { name: await precedentName(ctx.store, day, sig), finder };
  }
  return {
    result: first ? 'loophole' : 'known',
    damage: r.damage,
    pointsGained: gained,
    signature: sig,
    precedent,
    subpoenasLeft,
    hunterPoints,
  };
};

export const postName = async (ctx: Ctx, sig: string, adjective: string, noun: string): Promise<NameResponse> => {
  const { uid } = requireUser(ctx);
  const { day, isToday, scenario } = await viewDay(ctx);
  if (!isToday) throw new HttpError(409, 'Case closed.');
  const raw = await ctx.store.hGet(K.sig(day), sig);
  if (!raw || (JSON.parse(raw) as { finderId: string }).finderId !== uid) throw new HttpError(403, 'Not your loophole.');
  const w = WORDS[scenario.skin];
  if (!w.adjectives.includes(adjective) || !w.nouns.includes(noun)) throw new HttpError(400, 'Unknown words.');
  const name = `The ${adjective} ${noun}`;
  const ok = await ctx.store.hSetNX(K.sigName(day), sig, name);
  if (!ok) return { name: (await precedentName(ctx.store, day, sig)) ?? name };
  await ctx.store.hIncrBy(K.user(uid), 'named', 1);
  return { name };
};

export const getCourt = async (ctx: Ctx, dayParam: number | null): Promise<CourtResponse> => {
  const t = await today(ctx);
  const day = dayParam ?? ctx.postDay ?? t;
  if (day > t) throw new HttpError(404, 'No such case.');
  const scenario = scenarioForDay(day);
  const closed = day < t;
  const uid = ctx.uid;

  const [myLaw, hunters, sigRows] = await Promise.all([
    uid ? readLawCard(ctx.store, day, uid, closed) : null,
    topN(ctx.store, K.lbHunters(day), 10),
    ctx.store.zRange(K.sigsByTime(day), 0, 19, { by: 'rank', reverse: true }),
  ]);

  let breachesOnMine: CourtResponse['breachesOnMine'] = [];
  if (uid && myLaw) {
    const top = await topN(ctx.store, K.breachesOn(day, uid), 10);
    const inputs = await hMGetSafe(ctx.store, K.breachInputs(day, uid), top.map((r) => r.member));
    breachesOnMine = top.flatMap((r, i) => {
      const raw = inputs[i];
      if (!raw) return [];
      const v = JSON.parse(raw) as { hunter: string; breach: Breach };
      return [{ hunter: v.hunter, damage: r.score, breach: v.breach }];
    });
  }

  const sigs = sigRows.map((r) => r.member);
  const [sigRaw, names] = await Promise.all([
    hMGetSafe(ctx.store, K.sig(day), sigs),
    hMGetSafe(ctx.store, K.sigName(day), sigs),
  ]);
  const precedents: Precedent[] = sigs.flatMap((s, i) => {
    const raw = sigRaw[i];
    if (!raw) return [];
    const v = JSON.parse(raw) as { finder: string; example: Breach; firstDamage: number };
    return [{ signature: s, name: names[i] ?? null, finder: v.finder, example: v.example, firstDamage: v.firstDamage }];
  });

  const hunterNames = await Promise.all(hunters.map((h) => ctx.store.hGet(K.user(h.member), 'name')));

  let verdict: CourtResponse['verdict'] = null;
  if (closed) {
    const top = await topN(ctx.store, K.lbMakers(day), 5);
    const makers = await Promise.all(
      top.map(async (r) => {
        const [name, law] = await ctx.store.hMGet(K.law(day, r.member), ['username', 'law']);
        return { rank: r.rank, username: name ?? 'someone', score: r.score, law: JSON.parse(law ?? '{"clauses":[],"fallback":"arrival"}') as Law };
      })
    );
    const myRank = uid ? await rankOf(ctx.store, K.lbMakers(day), uid) : null;
    const worstRaw = uid ? await ctx.store.hGet(K.law(day, uid), 'worst') : undefined;
    verdict = {
      makers,
      myFinal: myLaw?.final ?? null,
      myRank,
      total: await ctx.store.zCard(K.lbMakers(day)),
      worstAgainstMe: worstRaw ? (JSON.parse(worstRaw) as Breach | null) : null,
    };
    if (uid && myRank) {
      const best = await ctx.store.hGet(K.user(uid), 'bestRank');
      if (!best || myRank < Number(best)) await ctx.store.hSet(K.user(uid), { bestRank: String(myRank) });
    }
  }

  let stats: CourtResponse['stats'] = null;
  if (uid) {
    const u = await ctx.store.hGetAll(K.user(uid));
    stats = {
      streak: liveStreak(u.lastSignDay ? int(u.lastSignDay) : null, int(u.streak), t),
      bestRank: u.bestRank ? int(u.bestRank) : null,
      named: int(u.named),
    };
  }

  return {
    day,
    caseNo: caseNumber(day),
    scenarioId: scenario.id,
    closed,
    myLaw,
    breachesOnMine,
    hunters: hunters.map((h, i) => ({ rank: h.rank, username: hunterNames[i] ?? 'someone', score: h.score })),
    precedents,
    verdict,
    stats,
  };
};
