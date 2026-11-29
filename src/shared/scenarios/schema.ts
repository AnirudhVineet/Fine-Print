import { z } from 'zod';

const traitId = z.string().min(1);

const traitDef = z.object({
  id: traitId,
  label: z.string().min(1).max(16),
  icon: z.string().min(1).max(8),
  blurb: z.string().min(1),
});

const claimant = z.object({
  id: z.string().min(1),
  traits: z.array(traitId).max(2),
  arrival: z.number().int().min(0),
});

const nonNeg = z.number().int().min(0);

export const scenarioSchema = z
  .object({
    id: z.string().min(1),
    skin: z.enum(['inn', 'lifeboat', 'garage', 'cafeteria']),
    title: z.string().min(1),
    blurb: z.string().min(1),
    resources: z.object({ normal: z.number().int().min(1).max(6), special: z.literal(1) }),
    normalLabel: z.string().min(1),
    specialLabel: z.string().min(1),
    claimantLabel: z.string().min(1),
    traits: z.array(traitDef).min(4).max(5),
    baseQueue: z.array(claimant).min(5).max(6),
    values: z.object({
      filled: nonNeg,
      perTrait: z.record(z.string(), nonNeg),
      turnAwayPenalty: z.record(z.string(), nonNeg),
    }),
    mandate: z.object({ specialTo: traitId, penalty: nonNeg }),
    budget: z.object({ slots: z.literal(3), traitsPer: z.literal(2) }),
    ink: z.union([z.literal(2), z.literal(3), z.literal(4)]),
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    par: z.object({ bestFinal: z.number().int(), bestYield: z.number().int() }).optional(),
  })
  .superRefine((s, ctx) => {
    const ids = s.traits.map((t) => t.id);
    const bad = (msg: string) => ctx.addIssue({ code: 'custom', message: msg });
    if (new Set(ids).size !== ids.length) bad('duplicate trait ids');
    if (s.mandate.specialTo !== ids[0]) bad('mandate trait must be traits[0]');
    for (const id of ids) {
      if (!(id in s.values.perTrait)) bad(`perTrait missing ${id}`);
      if (!(id in s.values.turnAwayPenalty)) bad(`turnAwayPenalty missing ${id}`);
    }
    s.baseQueue.forEach((q, i) => {
      if (q.arrival !== i) bad(`baseQueue[${i}] arrival must be ${i}`);
      if (q.id !== `b${i}`) bad(`baseQueue[${i}] id must be b${i}`);
      if (new Set(q.traits).size !== q.traits.length) bad(`baseQueue[${i}] duplicate traits`);
      for (const t of q.traits) if (!ids.includes(t)) bad(`baseQueue[${i}] unknown trait ${t}`);
    });
  });
