import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { ensureTodayPost } from '../core/post';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    const { postId } = await ensureTodayPost();
    return c.json<TriggerResponse>({ status: 'success', message: `Case post ${postId}` }, 200);
  } catch (error) {
    console.error(`install post failed: ${error}`);
    return c.json<TriggerResponse>({ status: 'error', message: 'Failed to create post' }, 400);
  }
});
