import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { ApiError } from '../../shared/types';
import {
  HttpError,
  getCase,
  getCourt,
  getDeck,
  getInline,
  postBreach,
  postName,
  postOnboarded,
  postSign,
} from '../game/handlers';
import { serverCtx } from '../core/post';

const Trait = z.string().min(1).max(24);
const LawZ = z.object({
  clauses: z.array(z.object({ if: Trait, then: z.enum(['first', 'special', 'last', 'turnAway']) })).max(4),
  fallback: z.enum(['arrival', 'reverseArrival']),
});
const BreachZ = z.object({
  troublemakers: z.array(z.array(Trait).min(1).max(2)).min(1).max(3),
  position: z.number().int().min(0).max(12),
});

const run = async <T>(c: Context, fn: () => Promise<T>) => {
  try {
    return c.json(await fn());
  } catch (e) {
    if (e instanceof HttpError) return c.json<ApiError>({ error: e.message }, e.status);
    if (e instanceof z.ZodError) return c.json<ApiError>({ error: 'Malformed paperwork.' }, 400);
    console.error(e);
    return c.json<ApiError>({ error: 'Lost the paperwork.' }, 500);
  }
};

const body = async <T>(c: Context, schema: z.ZodType<T>): Promise<T> => schema.parse(await c.req.json());

export const api = new Hono();

api.get('/inline', (c) => run(c, () => getInline(serverCtx())));
api.get('/case', (c) => run(c, () => getCase(serverCtx())));
api.get('/deck', (c) => run(c, () => getDeck(serverCtx())));
api.get('/court', (c) =>
  run(c, () => {
    const d = c.req.query('day');
    return getCourt(serverCtx(), d === undefined || d === '' ? null : z.coerce.number().int().parse(d));
  })
);
api.post('/onboarded', (c) => run(c, () => postOnboarded(serverCtx())));
api.post('/sign', (c) =>
  run(c, async () => {
    const { law } = await body(c, z.object({ law: LawZ }));
    return postSign(serverCtx(), law);
  })
);
api.post('/breach', (c) =>
  run(c, async () => {
    const { targetId, breach } = await body(c, z.object({ targetId: z.string().min(1).max(40), breach: BreachZ }));
    return postBreach(serverCtx(), targetId, breach);
  })
);
api.post('/name', (c) =>
  run(c, async () => {
    const r = await body(
      c,
      z.object({ signature: z.string().regex(/^[0-9a-f]{8}$/), adjective: z.string().max(16), noun: z.string().max(16) })
    );
    return postName(serverCtx(), r.signature, r.adjective, r.noun);
  })
);
