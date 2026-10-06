# 08. The same contract as a web handler

[Course index](README.md)

Small Plates has no server. This chapter is a bridge for learners heading to CRUD web work: it restates the repository's contract as HTTP. The code below is **illustrative** — it is not in this repo and was not run — but its validation mirrors `src/core/setValidation.ts` exactly.

| App (`src/db/repos.ts`) | HTTP equivalent |
|---|---|
| `assertValidSetNumber` throws before SQL | `400`, no query |
| `changes === 1` → `true`, listeners notified | `200` with the stored row; the client re-renders from the response |
| `changes === 0` → `false`, no notification | `404`; the client says "already removed" and refetches |
| (not in the app) edits to a completed workout | `409`, enforced in the `WHERE` clause so the check and the write are one statement |

```ts
// Express + Zod + Prisma sketch
const patchSet = z.object({
  actualWeightKg: z.number().finite().min(0).nullable().optional(),
  actualReps: z.number().int().min(0).nullable().optional(),
  rpe: z.number().finite().min(0).max(10).nullable().optional(),
  isFailure: z.boolean().optional(),
  completedAt: z.number().int().nullable().optional(),
  note: z.string().optional(),
}).strict();

sets.patch('/sets/:id', async (req, res) => {
  const parsed = patchSet.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });
  const result = await prisma.setEntry.updateMany({
    where: { id: req.params.id, entry: { workout: { isCompleted: false } } },
    data: parsed.data,
  });
  if (result.count === 1) return res.json(await prisma.setEntry.findUnique({ where: { id: req.params.id } }));
  const exists = await prisma.setEntry.findUnique({ where: { id: req.params.id }, select: { id: true } });
  return res.status(exists ? 409 : 404).end();
});
```

Notes for review:

- `.strict()` rejects unknown keys with a 400. The app instead **ignores** keys outside its mapping (`repos-mutations.test.ts:83-91`). Both are defensible; pick one deliberately.
- `updateMany` returns a count, the HTTP analogue of `changes`. `update` would throw on no match instead.
- The app allows editing sets of a completed workout; the `409` row is a policy you would be adding, not translating.

## Exercise

Write four supertest cases for this handler (400 for `{ actualReps: 2.5 }`, 404 for an unknown id, 409 for a set in a completed workout, 200 for a valid patch), then a `DELETE /sets/:id` that mirrors `deleteSet`: 204 when `count === 1`, 404 when `0`.

**Check.** This is outside the repo, so the check is your own test run: all five cases pass, and the 400 case asserts that no database call was made.
