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
