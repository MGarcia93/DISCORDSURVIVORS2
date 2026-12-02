# Campaign definitions

`validateCampaignDefinition(input, references)` validates a version-1 definition
and returns either an isolated, deeply frozen definition or an
`invalid-campaign` error with its field path. It does not start activities,
resolve routes, run predicates, load story chapters or modify its input.

```typescript
import { validateCampaignDefinition } from './campaignDefinition.js';

const result = validateCampaignDefinition({
  schemaVersion: 1,
  id: 'development',
  contentRevision: 'draft-1',
  entryStepId: 'development.entry',
  chapters: [{
    id: 'development.chapter', title: 'Development chapter',
    stages: [{
      id: 'development.stage', title: 'Development stage',
      steps: [{
        id: 'development.entry', type: 'event', eventId: 'intro',
        routes: [{ id: 'development.finish', target: { kind: 'end' } }],
      }],
    }],
  }],
}, {
  encounters: new Set(), events: new Set(['intro']), rests: new Set(),
  specials: new Set(), scenes: new Set(),
});
```

## Definition rules

- Chapter, stage and step counts come from nonempty arrays, not fixed totals.
- IDs are globally unique across the campaign, chapters, stages, steps and routes.
  They start with a letter and contain only letters, digits, `_`, `.` or `-`.
- Steps are `combat`/`boss` with `encounterId`, `event` with `eventId`,
  `rest` with `restId`, or `special` with registered `activityId`.
  Optional `beforeSceneId`/`afterSceneId` must reference registered scenes.
- Capability registries provide known IDs without importing actual story modules.
  Registration establishes reference validity, not an implemented gameplay handler.
- Each step has ordered routes. Conditional routes use trusted synchronous
  `(context: CampaignRouteContext) => boolean` callbacks; the last route is the
  single unconditional fallback. Callback behavior is checked by its author's
  types/tests, not by executing it during validation.
- A `combat`/`boss` step may also declare `encounterRules`: ordered rules with an
  optional trusted `when` and a closed `setup` patch. The patch declares the battle
  limit with `deadline: { afterTurns, onExpire }`, where `onExpire` is `'defeat'` or
  `{ escape: combatantId }`, disables a content-declared limit with `deadline: null`,
  or blocks the effective clock with `deadlineBlocked: true`. Matching rules merge in
  order at activity start and travel with the activity as `encounterSetup`, so the
  battle owner applies them; the definition never imports the combat module. A rule
  predicate that throws or does not return a boolean rejects the start and leaves the
  campaign untouched.
- A route targets `{ kind: 'step', id }` or `{ kind: 'end' }`. Cross-stage and
  cross-chapter step references work; cycles are unsupported in this bounded
  first version. Every path therefore has a structural terminal continuation.
- The result copies/freezes data containers, preserving trusted function values.
  No executable strings, serialized callbacks, live progress or renderer state.

Tests: `npm test -- tests/campaignDefinition.test.ts`; typecheck: `npm run typecheck`.
Runtime route selection and progress belong to T3, not this validator.

## Campaign state owner (T3)

`createCampaign(definition, references, { instanceId })` reuses the definition
validator and returns a new in-memory owner or a definition error. `view()` returns
an immutable snapshot; earlier snapshots do not change after later commits.

- Register `startHandler` for `activity.start` on the T12 dispatcher. It accepts
  only the currently available node and allocates a fresh activity instance.
- A trusted capability coordinator calls `prepareResult` with campaign instance,
  expected revision, activity instance, result method and optional confirmed deaths.
  This is deliberately not an unrestricted UI completion command.
- `prepareChoice` proposes one choice/option and finite scalar flag updates. T7
  must validate the offered option and coordinate this commit with its playback
  cursor; the campaign owner does not invent dialogue options or skill checks.
- Prepare/commit uses T12's `PreparedTransition`. Preparation has no side effects;
  commit atomically replaces state. A stale prepared transition throws before
  mutation and must never be reused by a coordinator.
- Starting a battle step resolves its `encounterRules` against the current flags,
  choices and confirmed deaths. The merged patch is exposed twice: on
  `activeActivity.encounterSetup` for inspection and in the `activity.started`
  fact as `setup`, which the encounter controller merges over the base battle
  setup. Later matching rules win per field.

Accepted results are `completed` for event/rest/special capabilities and
`victory`, `defeat` or `negotiated` for combat/boss capabilities. These are trusted
capability results, not implementation of combat, rest recovery or negotiation.
T4/T8 must prepare their own actual effects before coordinated commitment.

On success, routes evaluate in order against immutable flags, choices and
`deadSheetIds`. The first matching route wins, ending in a step or campaign end.
Invalid/throwing predicates reject the entire proposal without recording partial
deaths, choices or progression. Missing or invalid facts are never implicit success.
`deadSheetIds` is optional in the existing route-context type for backward
compatibility, and is always supplied by this owner from confirmed deaths.

Only pending nodes unreachable from the chosen target become skipped; resolved
and negotiated nodes remain resolved. Availability does not start another activity.
Stages with resolved nodes complete only when every node is resolved or skipped;
entirely skipped stages are not completed. Chapter/stage IDs come from data.

**Defeat ends the run.** The current node becomes failed, future starts/choices/
results reject, and `campaign.defeated` plus `dialogue.requested` signal the future
defeat presentation. `pendingDialogue` contains a reason and activity identity,
not authored text. No retry, checkpoint restoration, revival or dialogue content
is implemented. Defeat is not `campaign.completed` or successful node resolution.

Confirmed deaths retain member/sheet identity and optional encounter provenance.
Existing deaths are never removed; repeated confirmation emits no second death.
Any explicitly supplied encounter provenance must match the original record;
contradictory or newly substituted provenance rejects without changing state.
No deaths are inferred from victory/defeat or HP. Recording a dead sheet does not
remove its member from narrative choices. Roster/HP/resource projection remains
T4/D2 work; saves, actual dialogue playback and menu navigation remain separate.

Tests: `npm test -- tests/campaignState.test.ts tests/campaignDefinition.test.ts`.
Risk: item 4 — revision-sensitive coordinated commits and activity lifecycle.
