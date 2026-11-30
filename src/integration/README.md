# Campaign combat boundary

Every campaign encounter runs on the tactical board. The adapter supplies persistent sheet resources
to the tactical session; the encounter controller coordinates T3 results through T12 before publishing
facts. No story modules, XP, recovery scheduler, storage or objective rules are imported.

## Composition

1. Call `initializeRunResources(content, encounterId, bindings)` **once for a new run**. Never use it as a missing-ledger fallback between encounters. Schema v2 content builds the roster through `tacticalRoster`; schema v1 keeps the slot-domain construction used by the console and domain tests.
2. Create `createEncounterController({ campaign, resources, roster, tactical })`. The injected roster provider supplies validated combat content, a seed and explicit actor-instance/actor-definition/sheet/member bindings; `tactical` supplies the terrain setup and AI profile. A combat activity without tactical setup is rejected instead of falling back.
3. Register `startHandler` for `activity.start`, `openHandler` for `combat.open`, and `actionHandler` for `combat.act` on the same injected dispatcher. Do not also register the campaign's uncoordinated start handler.
4. Starting a combat preflights the roster with `prepareTacticalCampaignBattle` and commits the campaign activity plus an **opening** encounter (revision 0). Submit `combat.open` with `{}` to resolve initialization. If opening automatically defeats the party, the defeat is committed in that same transition.
5. Present `controller.view().battle` once non-null. Submit `combat.act` with `{ action: TacticalCommand }` (`move`, `ability`, `item`, `inspect`, `wait`), targeting owner `encounter`, the current instance ID and expected revision. Each accepted open/action increments encounter revision once.

The campaign start still targets owner `campaign` and its revision. Definition IDs remain in snapshot v2; runtime encounter IDs are `${activityInstanceId}.encounter` in controller views/fact envelopes. Screen disposal and controller disposal do not complete or cancel a logical activity.

## Continuity and rejection

| Boundary | Invariant |
| --- | --- |
| Roster | Exactly one explicit mapping for every supplied ally. Remove only permanently dead mapped sheets; retain supplied positions/gaps. Never substitute a replacement. Zero eligible allies reject before campaign start. |
| Resources | Require existing sheets and complete finite/unlimited ledgers, including dead sheets. Check HP, configured maxima, remaining values, equipped IDs and uniqueness. No silent initialization or recharge. |
| Encounter | `prepareTacticalCampaignBattle` validates sheets, builds the board from explicit terrain and cells, and creates the tactical session. The planner enumerates only legal plans. |
| Closure | Keep actual HP, spent uses and deaths. Tactical closure removes temporary conditions; no outside-combat tick. Victory never heals. |
| Death | Only engine-confirmed dead mapped allies go through T3 `prepareResult`, preserving its identity/provenance merge validation. Downed is not permanent death. |
| Failure | Invalid actions and blocked candidates discard all candidate state/facts, including RNG/uses and automatic transitions. Duplicate/stale commands are rejected by T12. No progress or fabricated terminal outcome. |

`controller.resources()` is the last committed **between-encounter** resource ledger; while combat is active, the tactical session owns current HP/uses/downed state. On actual closure the ledger, encounter and T3 result commit synchronously before subscribers run. There is no persistence claim.

## Facts and checkpoints

`tacticalBattleSession.ts` exposes `openTacticalBattle` and `performTacticalCommand`; their `BattleFacts` collector calls no subscriber during resolution. `combat.transition` wraps each isolated typed `BattleFact` with runtime encounter ID, definition ID and explicit bindings; T12 supplies ordered sequence/causation metadata.

- Turn start is recorded after a successful tactical turn begin, followed by actual poison HP deltas without an invented poison source.
- Action resolution records actual player/enemy/heal/multiattack metadata, but no movement fact: presentation derives walking from board deltas. Stunned/nonliving skips produce turn boundaries, not fake actions.
- HP loss is the immediate boundary delta, **not** rolled damage. Ordered attack metadata contains only executed attacks. Status application/expiry is observed at action/turn boundaries; no per-hit ordering is inferred.
- End-turn deltas and the turn-ended fact follow a successful tactical end. Terminal finalization records confirmed status changes; T3 completion/death facts follow the combat facts in the same committed batch.

These are observation checkpoints only. T13 interruptible objective effects, pause/resume and global-round clocks are not implemented. Failing or absent subscribers cannot decide results.

## Verification

Focused: `npm test -- tests/tacticalCampaignBattle.test.ts tests/tacticalBattleSession.test.ts tests/tacticalEncounterController.test.ts tests/tacticalCampaignFixture.test.ts tests/spellCharges.test.ts`.

Browser: `npm run test:browser -- tests/browser/tacticalCampaign.e2e.ts`; the campaign flows drive the same board through `tests/browser/tacticalPlay.ts`. Automated functional success does not constitute visual approval.
