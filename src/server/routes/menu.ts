import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { redis } from '@devvit/web/server';
import { ensureTodayPost, postUrl } from '../core/post';
import { K } from '../game/keys';

export const menu = new Hono();

menu.post('/open-case', async (c) => {
  try {
    const { postId } = await ensureTodayPost();
    return c.json<UiResponse>({ navigateTo: postUrl(postId) }, 200);
  } catch (error) {
    console.error(`open-case failed: ${error}`);
    return c.json<UiResponse>({ showToast: 'Lost the paperwork. Retry?' }, 400);
  }
});

/** Dev/test only: shift the game clock so next-day flows can be playtested. */
const shift = (delta: number | null) => async () => {
  const cur = Number((await redis.get(K.cfgOffset)) ?? 0);
  const next = delta === null ? 0 : cur + delta;
  await redis.set(K.cfgOffset, String(next));
  const { postId } = await ensureTodayPost();
  return { next, postId };
};

menu.post('/dev-next-day', async (c) => {
  const { next, postId } = await shift(1)();
  return c.json<UiResponse>({ showToast: `Day offset ${next}`, navigateTo: postUrl(postId) }, 200);
});
menu.post('/dev-reset-day', async (c) => {
  const { postId } = await shift(null)();
  return c.json<UiResponse>({ showToast: 'Day offset reset', navigateTo: postUrl(postId) }, 200);
});

/** Dev: write today's stored state to the logs (for debugging playtests). */
menu.post('/dev-dump', async (c) => {
  const { context: ctx } = await import('@devvit/web/server');
  const { serverCtx } = await import('../core/post');
  const { today } = await import('../game/handlers');
  const day = await today(serverCtx());
  const uid = ctx.userId ?? '';
  const [cs, law, user, ud, makers, hunters, sigs, names] = await Promise.all([
    redis.hGetAll(K.case(day)),
    redis.hGetAll(K.law(day, uid)),
    redis.hGetAll(K.user(uid)),
    redis.hGetAll(K.userDay(day, uid)),
    redis.zRange(K.lbMakers(day), 0, 9, { by: 'rank', reverse: true }),
    redis.zRange(K.lbHunters(day), 0, 9, { by: 'rank', reverse: true }),
    redis.hGetAll(K.sig(day)),
    redis.hGetAll(K.sigName(day)),
  ]);
  console.log(`[fp-dump] day=${day} case=${JSON.stringify(cs)}`);
  console.log(`[fp-dump] me=${ctx.username} user=${JSON.stringify(user)} today=${JSON.stringify(ud)}`);
  console.log(`[fp-dump] myLaw=${JSON.stringify(law)}`);
  console.log(`[fp-dump] makers=${JSON.stringify(makers)} hunters=${JSON.stringify(hunters)}`);
  console.log(`[fp-dump] loopholes=${JSON.stringify(sigs)} names=${JSON.stringify(names)}`);
  return c.json<UiResponse>({ showToast: 'State written to logs' }, 200);
});
