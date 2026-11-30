# Independent game modules — T1 contracts

Status: design baseline, 2026-11-21. Documentation only; no runtime implementation.
Scope: shared boundaries for [the game-first plan](10_PLAN_CAMPANA_NODOS.md). Implementing sessions choose internal classes and algorithms, not independent incompatible connections.

## Rules to preserve

- Build reusable capabilities with minimal fixtures before integrating real story content.
- Real story checks coverage. A new reaction to supported events normally needs only a scoped listener/configuration; missing mechanics require an explicit capability extension.
- The composition root injects module ports. Combat never imports story or campaign definitions. Listeners never directly mutate another module's state.
- Keep existing story types/callbacks, combat APIs, standalone behavior, console output and snapshot v1 compatible. No dependencies or save formats change in T1.

## Existing API reconciliation

| Surface | Verified baseline | Integration constraint |
| --- | --- | --- |
| `src/presentation/tacticalBattleSession.ts` | `openTacticalBattle(session, profile)`, `performTacticalCommand(view, command, profile)`; move/ability/item/inspect/wait | Adapt application requests without replacing the tactical domain APIs |
| `BattleView` | Snapshot, phase `player/finished/blocked`, outcome `ongoing/victory/defeat`, string reports/error | Blocked is not completion; reports are not typed facts |
| `openBattle` | Several automatic turns and finalization may occur before returning | T4 needs real facts/checkpoints inside resolution, not reconstructed actions from final snapshots/logs |
| `src/combat/combatSnapshot.ts` | V1 snapshot; `importCombatSnapshot` restores without advancement | Load does not implicitly call `openBattle`, roll or tick |
| `src/combat/createEncounter.ts` | Fresh actors start alive/full HP | Campaign adapter must honor approved persistent roster/resources, never revive dead sheets |
| `src/combat/abilityUses.ts` | Separate ledger; `restoreAbilityUses` restores surviving allies' uses | Reuse hook; it is not HP healing or a rest scheduler |
| `src/story/storyTypes.ts` | Read-only `StoryContext`, `StoryEvent`, synchronous predicates | Project committed facts/views into existing types; do not replace authored callback contracts |
| `src/story/storyContract.ts` | Authoring cues/bindings; validation returns `runtimeReady: false` | A binding declaration is not an implemented handler |
| `src/story/storyCatalog.ts`, `src/story/campaign.ts` | Lazy loaders and metadata | Reuse later; no real-chapter import required for foundation fixtures |

## Module contracts

Names below are application-level design vocabulary, not existing exports. Ports are interfaces, not separate services or mandated classes.

| Module / task | Owned state | Inputs / commands | Outputs | Forbidden responsibility |
| --- | --- | --- | --- | --- |
| Definitions / T2 | Immutable validated nodes/routes | Definitions, reference registries | Validation and definitions | Live progress, rendering |
| Campaign / T3 | Location, eligible/resolved/skipped nodes, choices/flags, permanent sheet deaths, consumed markers | `activity.start`, coordinated results/choice effects | `campaignView`, activity/stage/choice/death/completion facts | Combat damage, dialogue cursor, I/O |
| Encounter controller/adapter / T4 | Encounter instance and command/commit lifecycle | `combat.act`, prepared content/roster/seed, existing API | `battleView`, ordered real combat facts | Plot branches, duplicated combat rules |
| Map / T5 | Presentation/focus | Definitions, `campaignView`, user input | `activity.start` request | Eligibility or progress truth |
| Persistence / T6 | Serialization/validation/I/O status | Consistent capture, `save.request/load.request` | Validated candidate and explicit I/O result | Gameplay policy or effect replay |
| Dialogue/choices / T7 | Playback instance/cursor/offered options | `dialogue.open/advance`, `choice.select`, read-only context | `dialogueView`, `story.advanced`, choice proposal | Direct flag/resource/death writes |
| Rest / T8 | Preparation/recovery proposal | `rest.confirm`, approved definition/eligible roster | Coordinated recovery, `rest.confirmed` | Revival/unapproved recovery |
| Battle dialogue / T9 | Scoped queue/repetition/pause ownership | Facts, configured reactions | Presentation requests, optional pause/resume | Outcome authority |
| Story integration / T10,T14 | Authored reference/binding mapping | Lazy catalog, configuration, module APIs | Supported capability requests | Plot-specific module internals |
| Progression / T11, deferred | XP/learning and approved calculations | Identifiable reward, learning definitions | Proposal/read model | Invented values or combat algorithms |
| Dispatcher / T12 | Handler registry, queue, subscription lifetime | Commands, committed fact batches | Owner result, ordered notification | Any game state |
| Encounter rules / T13 | Configured objectives/checkpoint evaluation | Candidate facts, logical checkpoint, approved rules | Effect/result proposal to controller | Arbitrary listener mutation |
| Shell/menu/interface / T15 | Screen navigation/lifetime/interaction | Registered screens, views, user intents | Commands, `screenView`, disposal | Duplicate progress, fake completion, invented menu features |

T7 validates the active offered choice; campaign validates/records its consequences. The application coordinates both before cursor advancement or success publication. Offered options and committed choices are not competing authoritative copies.

## Common protocol

Conceptual shapes only; implementations use closed discriminated unions for type/owner/payload, not arbitrary dispatch strings.

```typescript
type Command<P> = {
  schemaVersion: 1; id: string; type: string; sessionId: string;
  target: { owner: string; instanceId: string; expectedRevision: number };
  payload: P;
};
type Fact<P> = {
  schemaVersion: 1; id: string; type: string; sessionId: string;
  streamId: string; sequence: number; owner: string; instanceId: string;
  revision: number; causationId: string; activityInstanceId?: string; payload: P;
};
type CommandResult =
  | { ok: true; commandId: string; revision: number; factIds: readonly string[] }
  | { ok: false; commandId: string; code: string; path?: string; message: string };
```

- Definition IDs identify reusable data; visits, activities, encounters and playback have distinct instance IDs. Revisiting creates a new instance.
- Member, permanent sheet, actor definition and encounter actor instance IDs are distinct; adapter mappings are explicit, never inferred from party position.
- One publication stream per application session; sequence strictly increases across owners. Revision increases per owning aggregate per accepted transition. Facts may share a revision, never IDs/sequences.
- Causation names the initiating command or initialization operation. Automatic actions retain that cause without fabricated player commands.
- Validate type/schema, target/session, revision, payload, lifecycle and eligibility before mutation. Reject duplicate IDs, stale instances/revisions and unresolved bindings.
- Rejection preserves gameplay state, RNG, use ledgers and owner revision; publishes no success facts. Codes: `invalid-command`, `stale-target`, `stale-revision`, `duplicate-command`, `ineligible`, `unresolved-binding`, `unsupported-capability`.
- Owners retain source IDs for persistent effect deduplication. No exactly-once transport or event-sourcing requirement.
- Views/facts expose isolated nested values, not writable engine references. TypeScript `readonly` alone is insufficient.

## First-slice command and fact vocabulary

| Command | Target / payload | Handler |
| --- | --- | --- |
| `activity.start` | Campaign / `{ nodeId }` | Campaign eligibility plus controller preparation, then new activity commit |
| `combat.act` | Encounter / `{ action: BattleCommand }` | Controller delegates existing ability/rescue/pass |
| `dialogue.open` | Narrative / `{ sceneId, activityInstanceId }` | Narrative validates registered data, creates playback |
| `dialogue.advance` | Playback / `{ cursorId }` | Narrative validates current cursor; cannot bypass choice |
| `choice.select` | Playback / `{ choiceId, optionId }` | Coordinated narrative eligibility and campaign commitment |
| `rest.confirm` | Rest activity / `{ restId }` | T8 coordinated approved recovery and consumed marker |
| `encounter.pause/resume` | Encounter / requester identity or matching pause token | Controller; D10 decides logical pause rules; visual overlays alone need no logical pause |
| `save.request/load.request` | Persistence / slot under approved D4 policy | T6 capture or validate candidate before coordinated replacement |

Deferred commands are reservations, not implemented handlers or approved mechanics. Register only capabilities implemented by the selected task.

Campaign facts: `activity.started { nodeId, activityInstanceId, kind, definitionId }`, `activity.completed { nodeId, activityInstanceId, result }`, `stage.entered/completed { stageId }`, `campaign.completed { campaignId }`, `choice.resolved { choiceId, optionId }`, `sheet.died { memberId, sheetId, encounterId? }`.

Only the coordinator produces `activity.completed` after validating capability evidence; it is not an unrestricted UI command. Result is a closed capability union, initially ordinary combat victory/defeat or completed event. Defeat is not successful node resolution or an approved retry policy. Cancellation/disposal/error/blocked never mean completion. Extend rest/nonstandard outcomes only with their approved capabilities.

S17 resolves defeat: T3 enters terminal `defeated`, preserves confirmed deaths, marks the node failed and emits `campaign.defeated` and `dialogue.requested` with reason `defeat`. Dialogue content/playback is deferred. T3's `prepareResult` and `prepareChoice` are trusted coordinator ports, not unrestricted UI commands; owners validate eligibility before coordinating commits. `activity.start` remains its registered command. The route read model gains optional `deadSheetIds`, always populated by T3, without replacing existing predicate types.

Combat facts reuse `StoryEvent` payload vocabulary: `turn.started/ended`, `action.resolved`, `damage.applied`, `status.applied/removed`, `actor.defeated`, `encounter.completed`. `encounterId` identifies the runtime instance, mapped separately from its definition. T4 documents exact actual emission points. Zero HP/actor defeat is not confirmed sheet death. Never fabricate capture/escape from ordinary outcomes.

`story.advanced { documentId, blockId }` follows committed playback advancement; fixtures use development IDs. Rest/inventory/objective/progression facts arrive with owner tasks, not merely because authoring types mention them.

## Commit and publication order

1. Queue command; resolve exactly one registered owner. Missing/duplicate handler registration rejects.
2. Validate and prepare candidates, without publishing. Multi-owner operations use coordinator and owner prepare/commit ports, not critical-state listeners.
3. Collect combat facts at turn start/action resolution/turn end/terminal boundaries, including automatic/skipped turns. Evaluate configured objective checkpoints before conflicting continuation/finalization. T13 requires approved clock/tie policy; absent objectives preserve existing mechanics.
4. Validate all proposals and commit consistent state. Confirmed deaths and choice consequences are visible before another activity starts. Discard failed candidates and facts; no half-applied selection/recovery.
5. Assign IDs/sequences; publish ordered committed facts. Invoke subscribers in registration order for repeatable observation, never outcome authority. Async visual completion is not logical order.
6. Catch/report presentation failures and continue notifying remaining subscribers; committed gameplay is unchanged.
7. Listener commands queue after the batch; validate revision when dequeued, never apply reentrantly. Infinite reaction chains are defects, not loop-until-success behavior.

Dispatcher ports: `registerHandler(type, handler)`, `dispatch(command)`, `subscribe(type, listener)`, `dispose()`. Handler registration/subscription return idempotent disposers. Disposed scopes reject work; old queued activity commands cannot mutate replacement instances. T12 chooses private structures/error plumbing, not gameplay policy.

## Screen lifetime and story projection

- Screen ports: `open(input)`, `present(readModel)`, idempotent `dispose()`. Own DOM/Phaser/input/animation handles, not domain state; internal renderer design remains T4/T15 work.
- Navigation is not completion. Dispose listeners on exit; any allowed cancellation goes through the owner. Closing a screen cannot silently cancel an encounter or unlock a node.
- Async work carries session/instance/screen-generation identity; ignore late callbacks from replaced/disposed screens.
- Story listeners match facts/pure conditions and request supported presentation or owner commands. No direct state writes, fabricated facts or log parsing.
- Explicit projection maps supported fact payloads to existing `StoryEvent`, owner views to `StoryContext`. Preserve scoped history, member/sheet identity and consumed markers; never serialize callbacks.
- Unknown facts need no story callback. Pending bindings stay unresolved, never successful no-ops. Integration/catalog owns lazy loading.
- Transient queues differ from persistent consumed markers; disposal cannot reset one-shots. First-death scene wiring is later integration; campaign owns confirmed deaths from the start.

## Open decisions and safe boundaries

| Boundary | Fixed contract | Still needed |
| --- | --- | --- |
| Ordinary combat | Preserve mechanics; facts from real transitions | T4 narrow instrumentation and baseline comparison |
| Activity result | Match instance/revision; commit before publish; unlock is not autostart; S17 defeat terminates the run | D2 roster/resources; actual defeat dialogue/menu presentation in T7/T15 |
| Rest | Explicit, deduplicated, no revival | T8 reconcile current approved GDD recovery rules; ask only about genuinely unresolved policy |
| Persistence | Consistent capture; validate before replace; no replay/reset | D4 slots/granularity; T6 application schema, no T1 format change |
| Dialogue | Read-only context, single committed option, optional hooks | D10 logical pauses; D11 real-story gaps only |
| Objectives | Check before conflicting continuation | D5 action/deadline/tie rules, no invented global round |
| Progression/inventory | Owner commands, identifiable effect source | T11/D7–D9, D12; no invented prices/checks/XP |

Open decisions do not block T2/T12 or standalone map/dialogue/menu fixtures. They block completion claims for affected production behavior. Fresh-battle defaults never substitute for campaign continuity.

## Handoff surfaces and acceptance

| Task | Proposed first surfaces | Required evidence |
| --- | --- | --- |
| T2 | New definition/validation files under `src/campaign/`, focused tests | Linear/choice fixtures; invalid/duplicate references and missing fallbacks reject |
| T12 | New `src/application/events/` files, focused tests | Single owner, ordered batches, rejection without mutation, no reentrancy, subscriber isolation/disposal |
| T3 | Campaign owner separate from definitions | Stale/duplicate completion rejection, route-state and persistent death/member separation |
| T4 | `src/integration/campaignBattle.ts`, controller, narrowly derived session instrumentation | Existing APIs/output/tests preserved; automatic/start-turn/skipped/terminal facts; absent/failing subscriber changes no outcome |
| T5/T7/T15 | Separate map/narrative/shell files under plan's proposed directories | Same source supports fixtures A/B; cleanup, current-choice validation, eligible navigation |

These are proposals, not blanket writer permission. Before each task derive exact existing paths, narrow new-file directories, ownership and check commands. T4 does not authorize a combat rewrite. Sessions decide internal helpers/classes without independently changing common contracts.

Fixtures A/B differ in IDs/text but share menu → map → dialogue/choice or ordinary battle → result → map. Neither imports real chapters or uses canonical names as logic. Only content/registration and content-specific assertions change, not module source. Save integration is tested with T6/D4, never a fake success label.

Future behavior work uses deterministic RED → GREEN when runnable. Implementing sessions verify exact focused tests and applicable runners: the plan records `npm test`, `npm run typecheck`, `npm run build`, `npm run typecheck:web`, `npm run build:web`, `npm run test:browser`. T1 claims none ran. Shared execution changes also preserve standalone output.

T1 acceptance is structural: module ownership/ports, first-slice command/fact identity, commit/publication, screen lifecycle, compatibility and unresolved policies are explicit. No runnable RED applies to this specification. T1 completion does not implement or authorize T2–T15.
