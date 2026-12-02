# Narrative playback (T7)

In-memory dialogue and choice playback. The module owns its cursor, currently offered
options and one-shot delivery; it never writes campaign progress, flags, resources,
deaths or saves.

## Scene definitions

`narrativeScene.ts` defines versioned runtime scenes:

- `cast` declares explicit speakers (`id`, `label`). Every line names its speaker; a
  dead sheet or an absent combat actor never implicitly changes who speaks.
- `line` steps may have a synchronous read-only `when(context)` predicate.
- `variant` steps choose the first matching variant and require an unconditional
  fallback as the last entry.
- A `choice` step must be the final step. Options are ordered; only the last may omit
  its condition, so at least one option is always eligible. Each option may request
  campaign flag values; the campaign owner validates and records them, not this module.
- `oneShot` scenes are consumed after their first finished playback.

`validateNarrativeScene(input)` returns a frozen copy or field-path errors. Conditions
are trusted application callbacks, not serialized save data; validation never executes
them.

## Session and player

`createNarrativePlayer({ consumed? })` owns one-shot consumption for a player lifetime
and validates scenes on `open(scene, context)`.

`createNarrativeSession(scene, context, hooks?)`:

- `view()` exposes the current line/speaker, offered options, phase and committed
  selection as immutable data.
- `advance()` resolves the next line or choice. A throwing or nonboolean predicate
  rejects with `handler-failed` and does not advance.
- `prepareChoice(optionId)` validates only currently offered options and returns one
  `{ proposal, commit }`. `commit()` is synchronous and single-use; a superseded,
  repeated or post-disposal commit throws. Campaign consequence application belongs to
  the application coordinator (T10/T14).
- `dispose()` is idempotent; later `advance`/`prepareChoice` calls reject with
  `disposed`.

Conditions read a caller-supplied `StoryContext` snapshot. Combat pauses, resume/save
of a playback cursor, canonical story text and the first-death producer are out of
scope; the `sheet.died`/member/sheet fields and one-shot policy already provide the
seam those later units wire.

Tests: `npm test -- tests/narrativeScene.test.ts tests/narrativeSession.test.ts`.
Risk: item 4 — choice preparation/commit ordering and playback lifetime.

## Battle dialogue triggers (T7)

`createBattleDialogue(rules)` consumes committed battle facts read-only. Each rule names a
`trigger`, a speaker policy, text and a per-encounter cap. Triggers match by fact type plus
optional fields: `action.resolved` (actor, target, ability, kind), `damage.applied`
(actor, minimum amount), `actor.defeated` (actor, status), `turn.started`/`turn.ended`
(actor) and `encounter.completed`.

`encounter.completed` accepts an optional `outcome` of `'victory'`, `'defeat'` or
`'escaped'`, so a listener can react to an escape or a time-out alone instead of any
completion. An unknown outcome is rejected during validation. Story-level triggers in
`src/story/` already branch on the same `outcome` field.
