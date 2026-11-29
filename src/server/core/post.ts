import { context, reddit, redis } from '@devvit/web/server';
import { caseNumber } from '../../shared/day';
import { scenarioForDay } from '../../shared/scenarios/today';
import { K } from '../game/keys';
import { today, type Ctx } from '../game/handlers';
import { topN } from '../kit/store';

export const postUrl = (postId: string) =>
  `https://www.reddit.com/r/${context.subredditName}/comments/${postId.replace(/^t3_/, '')}`;

export const serverCtx = (now = Date.now()): Ctx => {
  const pd = context.postData as { day?: unknown } | undefined;
  return {
    store: redis,
    now,
    uid: context.userId ?? null,
    username: context.username ?? null,
    snoovatar: context.snoovatar ?? null,
    postDay: typeof pd?.day === 'number' ? pd.day : null,
    postUrl,
  };
};

/** Idempotent: creates + highlights today's post if missing. Returns its id. */
export const ensureTodayPost = async (): Promise<{ postId: string; day: number; created: boolean }> => {
  const ctx = serverCtx();
  const day = await today(ctx);
  const existing = await redis.hGet(K.case(day), 'postId');
  if (existing) return { postId: existing, day, created: false };

  const s = scenarioForDay(day);
  const post = await reddit.submitCustomPost({
    title: `Case Nº ${caseNumber(day)}: ${s.title} — write a law nobody can break`,
    postData: { day, scenarioId: s.id },
  });
  await redis.hSet(K.case(day), { postId: post.id, scenarioId: s.id });
  try {
    await post.highlight();
  } catch (e) {
    console.warn(`highlight failed: ${e}`);
  }
  return { postId: post.id, day, created: true };
};

/** Award yesterday's titles once. Titles accumulate in our own user hash, flair text = joined titles. */
export const awardFlair = async (day: number) => {
  if (!Number.isFinite(day)) return;
  const doneKey = K.case(day);
  if (!(await redis.hSetNX(doneKey, 'flairDone', '1'))) return;
  const groups: [string, string][] = [
    [K.lbMakers(day), 'Ironclad'],
    [K.lbHunters(day), 'Loophole Lawyer'],
  ];
  for (const [key, title] of groups) {
    for (const row of await topN(redis, key, 3)) {
      try {
        const u = await redis.hGetAll(K.user(row.member));
        if (!u.name) continue;
        const titles = new Set((u.titles ?? '').split('|').filter(Boolean));
        titles.add(title);
        const text = [...titles].join(' · ');
        await redis.hSet(K.user(row.member), { titles: [...titles].join('|') });
        await reddit.setUserFlair({ subredditName: context.subredditName, username: u.name, text });
      } catch (e) {
        console.warn(`flair failed for ${row.member}: ${e}`);
      }
    }
  }
};
