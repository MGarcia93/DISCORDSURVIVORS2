# Local command and fact dispatcher

`createDispatcher<Commands, Events>({ sessionId, streamId, onSubscriberError })`
creates an isolated in-process transport. Command/event maps close the public
TypeScript vocabulary; no external broker, game state or story dependency exists.

## Ports

- `registerHandler(type, handler)` registers one owner and returns an idempotent
  unregister function. Duplicate registration throws without replacing its owner.
- `dispatch(command)` copies/freezes version-1 command data and returns a promise
  of an accepted result or rejection. Processing starts in a microtask; nested
  listener requests queue after the complete current fact batch.
- `subscribe(type, listener)` returns an idempotent unsubscribe function. Facts
  are delivered in publication order, listeners in registration order. Async
  presentation completion is not awaited and has no gameplay authority.
- `dispose()` removes handlers/listeners and rejects pending/future commands.
  Subscription/handler registration after disposal throws. Disposal is idempotent.

See `tests/dispatcher.test.ts` for a complete independent counter fixture.

## Authoritative handler contract

A handler supplies an `owner` ID, `currentRevision(instanceId)` returning the
current revision or `undefined` for a stale instance, and `prepare(command)`
returning a rejection or prepared transition. `CommandHandler`, `Command`,
`PreparedTransition` and `Rejection` are exported TypeScript types.

`currentRevision` and `prepare` are synchronous and side-effect-free. The owner
validates its payload, eligibility and any cross-owner proposals during preparation.
The dispatcher checks session/owner/instance/revision, registration lifetime and
duplicate command IDs before preparation. All valid submitted IDs are reserved
for the session, including rejected requests; retry with a new command identity.

An accepted preparation returns `{ ok: true, revision, facts, commit }`. Its
revision must be the target's next revision. Facts carry type, owner, instance,
revision, payload and optional activity identity. The dispatcher validates and
isolates fact data before invoking `commit`.

`commit` is synchronous, atomic and nonthrowing, applies the prepared owner state
and exposes the promised revision. Coordinated multi-owner commits are the
application owner's responsibility, not subscriber effects. This transport
cannot undo arbitrary writes performed by a broken handler. A thrown or inconsistent
commit returns `commit-failed` and closes the dispatcher with state explicitly
uncertain; it does not claim rejection preserved state or continue blindly.

## Facts and failure behavior

- After commit, the dispatcher assigns unique stream sequence IDs, session and
  causation metadata, then publishes the immutable batch. No mutable payload aliases
  pass from command caller, handler or observer into another participant.
- Payloads are acyclic plain data: null, strings, booleans, finite numbers, arrays
  and plain objects. Functions, class instances and executable values reject.
- Rejected commands publish no success facts or stream sequence increments.
  Owners must preserve state/RNG/resources on rejected preparation.
- Synchronous observer throws and asynchronous rejections are sent to
  `onSubscriberError`; other observers and logical results remain unchanged.
  A failing error reporter is contained as well.
- Subscriptions removed during notification stop receiving subsequent calls;
  new subscriptions begin with subsequent facts, never a replay of old facts.
  Disposal stops further notification, without undoing an already committed result.
- Queued work captures its handler registration identity. Unregistering/replacing
  a handler cannot redirect old commands to the replacement, even for the same type.
- Instance/revision eligibility is checked at execution, not just enqueue time.
  Old screen/activity callers cannot mutate a replacement instance.

The dispatcher does not persist IDs, promises or subscription registries. Persistent
effect deduplication belongs to owning modules and their save schemas. Configuration
and handler code are trusted application code, not a JavaScript sandbox.

Checks: `npm test -- tests/dispatcher.test.ts`, `npm run typecheck`, `npm test`.
Risk: item 4 — command queue and publication ordering; independent verification required.
