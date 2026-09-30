# Patch ownership and observable changes

## A set edit crosses three boundaries

Read [repos.ts](../../src/db/repos.ts), [hooks.ts](../../src/state/hooks.ts), and [setValidation.ts](../../src/core/setValidation.ts). A set edit begins as a partial object, becomes a parameterized SQL statement, and may produce a database-version notification that causes screens to query again. These are three distinct boundaries. A successful TypeScript assignment is not proof of acceptable domain data. A successful SQL call is not necessarily evidence that a row existed. A notification does not itself contain the changed workout.

Before beginning, be comfortable with object properties, undefined and null, callbacks, and a SQL update with a predicate. The lesson does not require knowledge of native module internals. You will trace the current function rather than generalize from how another framework handles forms. The important artifact is a table showing what the patch requests, what the repository binds, what SQLite reports, and what observers are told.

`updateSet` accepts a set identifier and a partial selection of editable fields. Its mapping determines the SQL columns it is willing to update. The function iterates that mapping, rather than assembling a column name from every arbitrary property supplied by a caller. This makes the mapping an ownership boundary: it says which persistent fields this operation controls. Parameterized values then separate data from the SQL statement structure.

Do not overstate the boundary. TypeScript's declared input shape improves normal caller checking, but runtime callers can still supply unexpected values. The function contains explicit runtime validation for selected numeric fields. It does not apply one universal validator to every field. Reviewing the real mapping and the `nonNumeric` set is more informative than declaring the entire input object validated because it has a type annotation.

## Absence, undefined, null, and zero

Consider four patches involving `actualReps`. If the property is absent, the mapping skips it. If it is present with undefined, the function also skips it. If it is present with null, the function includes a column assignment and binds null. If it is present with zero, numeric validation is invoked and zero is not skipped merely because it is falsy. These cases represent different editing intentions: leave the old value, leave the old value, clear the value, and record a numeric value.

An empty patch produces no SQL because no columns were collected. A patch containing only undefined values also produces no SQL. A patch that explicitly clears a field does produce SQL. This distinction is essential for form behavior. A form library that serializes every unedited field as null can turn an intended no-op into a destructive clear. A form that drops zero through a truthiness check can lose a legitimate entry before the repository ever sees it.

Use a worked example. A persisted set has weight forty, repetitions eight, RPE seven, and note "slow final rep". The user clears RPE and changes the note while leaving repetitions untouched. A patch with RPE null, a new note, and repetitions undefined should assign the first two intended fields and omit repetitions. The exact order of bound values follows the repository mapping, not the order in which the user touched controls. Tests should assert column-value alignment rather than assuming object insertion order is the SQL contract.

Now make the repetition value nonnumeric at runtime. The function rejects a non-number for a selected non-null numeric field. If an earlier field has already been appended to the local arrays, that does not mean the database has been partially updated: SQL execution happens only after the entire mapping loop. A late validation failure prevents the single update call. Local array mutation and durable database mutation must remain separate in your trace.

## Changes are an explicit result

After building columns and values, the repository appends the set identifier and executes a parameterized update. A result with zero changes returns false and does not call `bump`. A nonzero result increments the module's version, notifies subscribers, and returns true. The same broad pattern appears in deletion helpers: a stale identifier can yield false without sending a change notification.

The result should not be interpreted as a complete semantic diff between old and new objects. The function uses the database's affected-row report. It does not first compare every proposed value with the corresponding stored value. A proposed optimization that suppresses updates for equal values would require extra semantics and evidence. Do not attribute that optimization to the existing code simply because the method returns a boolean.

The boolean is useful precisely because a missing row can be an ordinary interaction outcome. A user may act on a screen whose set was deleted elsewhere in the local workflow. The repository does not need to invent an exception for every stale identifier. The screen still needs a deliberate policy: dismiss the editor, refresh the workout, or explain that the set no longer exists. A false result and a thrown storage exception should not be collapsed without considering their different meanings.

## Notifications are invalidations

The repository maintains a module-level numeric version and a set of listener callbacks. `bump` increments the version and invokes listeners. `useDbVersion` subscribes through `useSyncExternalStore`; `useDbQuery` memoizes the query result using the version and explicit dependencies. The notification says that a repository change may make a query stale. It does not carry a row-level patch for the screen to merge.

This design favors simplicity. A write to one part of the database can invalidate several queries, even when some returned values are unchanged. That is not automatically a bug. A performance exercise should measure query cost and rendering behavior before introducing a more elaborate subscription system. The current version is also process-local memory. It is not a durable database revision, a cross-process change feed, or a synchronization cursor suitable for a remote server.

Watch query dependencies carefully. The query function can close over an identifier. `useDbQuery` reruns based on version and the supplied dependencies, not by treating every new function identity as a reason to recompute. A screen that changes the identifier but omits it from dependencies can retain an inappropriate result until another invalidation happens. To assess an actual screen, inspect its call site. This lesson identifies the contract exposed by the hook; it does not claim every current screen violates it.

Subscription cleanup belongs in tests as well as components. A repository listener registered by one test can observe writes from another test if it is never removed. The resulting extra call counts look like application bugs but can be test pollution. Keep the unsubscribe callback and invoke it in cleanup even when an assertion fails. Likewise, tests should compare a captured starting version with the resulting version rather than assuming the module begins at zero in every execution context.

## A prediction laboratory

Draw columns for input patch, collected columns, bound values, SQL call count, database change count, return value, and notification count. Complete four rows: an empty patch, a valid patch against an existing set, the same patch against a missing set, and a patch with a later invalid numeric value. For the invalid case, mark database change count as not observed because no SQL call should occur. Do not fabricate a zero result from a call that never happened.

Then add a query lane. Start with a rendered workout and version twelve. A valid edit changes the database and bumps version to thirteen. The hook reads the new version and can recompute the query. A stale deletion that affects zero rows leaves version unchanged. The trace should show the difference between repository truth and the interface policy needed when a screen learns that its record is gone.

**SP-01.1: Patch matrix.** Predict outcomes for absent, undefined, null, zero, and an invalid nonnumeric repetition value. Include a mixed patch where the note is valid but repetitions are invalid. Explain why the note is not independently persisted before the error.

**SP-01.2: Notification contract.** A test subscribes, performs a missing-set deletion, and expects one notification because a SQL statement ran. Correct the expectation and explain which fact the notification is intended to communicate. Add cleanup and a version-delta assertion.

**SP-01.3: Query identity.** Design a small screen scenario where a query closes over workout A, then navigation selects workout B without a repository write. State the dependency that must change to make the hook recompute, and name the actual call-site evidence needed before reporting a bug. Keep your answer separate from a proposed replacement state-management library.

Review your table before reading the answers. The strongest explanations preserve the difference between a requested edit, an affected row, a notification, and a refreshed screen.
