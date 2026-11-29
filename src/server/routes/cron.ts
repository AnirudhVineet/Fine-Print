import { Hono } from 'hono';
import { awardFlair, ensureTodayPost } from '../core/post';

export const cron = new Hono();

/** 00:00 UTC daily. Idempotent: post creation keyed by day, flair guarded by a once-flag. */
cron.post('/daily', async (c) => {
  try {
    const { day, postId, created } = await ensureTodayPost();
    await awardFlair(day - 1);
    return c.json({ ok: true, day, postId, created });
  } catch (e) {
    console.error(`daily cron failed: ${e}`);
    return c.json({ ok: false }, 500);
  }
});
