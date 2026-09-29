# 08. The same change as a web handler

[Course index](README.md)

`updateSet` returns `true` when one row changed and `false` when none did; validation throws before SQL; a completed workout refuses edits. On an Express + Prisma server the same contract is a `PATCH /sets/:id` with four status codes.

```ts
import { Router } from 'express';
import { z } from 'zod';
import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const patchSet = z.object({
  actualWeightKg: z.number().min(0).max(1000).nullable().optional(),
  actualReps: z.number().int().min(0).max(1000).nullable().optional(),
  rpe: z.number().min(1).max(10).nullable().optional(),
  isFailure: z.boolean().optional(),
  completedAt: z.number().int().nullable().optional(),
  note: z.string().max(500).nullable().optional(),
}).strict().refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'At least one field is required.' });

export const sets = Router();
sets.patch('/sets/:id', async (req, res) => {
  const parsed = patchSet.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });      // assertValidSetNumber, as a schema
  const set = await prisma.setEntry.findUnique({ where: { id: req.params.id }, select: { workout: { select: { finishedAt: true } } } });
  if (set?.workout.finishedAt) return res.status(409).json({ error: 'This workout is completed; sets are read-only.' });
  const result = await prisma.setEntry.updateMany({ where: { id: req.params.id, workout: { finishedAt: null } }, data: parsed.data });
  if (result.count === 0) return res.status(404).json({ error: 'Set not found (it may have been removed).' });   // changes === 0 -> false -> 404
  res.status(200).json(await prisma.setEntry.findUniqueOrThrow({ where: { id: req.params.id } }));               // changes === 1 -> true -> 200
});
```

| app (`repos.ts`) | server |
|---|---|
| throws before SQL on an invalid number | 400 from the Zod schema, no query |
| `changes === 1` returns `true`, listeners notified | 200 with the row; the client re-renders from the response |
| `changes === 0` returns `false`, no notification | 404; the client shows "already removed" and re-queries (exactly what the screens do after the fix pass) |
| the completed-workout guard | 409, and the `finishedAt: null` predicate inside `updateMany` so the check and the write are one statement |

The `updateMany` with the workout predicate is the server's version of "the repository decides, the screen reacts": the UI cannot skip it, and two clients racing to edit a set on a workout being completed get one 200 and one 409, never a stale write.

## Exercise

Write the four supertest cases (400, 404, 409, 200) and then the `DELETE /sets/:id` that mirrors `deleteSet`'s boolean as 204/404.
