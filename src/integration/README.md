# Campaign combat boundary

Ordinary combat remains independently runnable. The adapter supplies persistent sheet resources to the existing engine; the encounter controller coordinates T3 results through T12 before publishing facts. No story modules, XP, recovery scheduler, storage or objective rules are imported.

## Composition

1. Call `initializeRunResources(content, encounterId, bindings)` **once for a new run**. Never use it as a missing-ledger fallback between encounters.
2. Create `createEncounterController({ campaign, resources, roster })`. The injected roster provider supplies validated combat content, a seed and explicit actor-instance/actor-definition/sheet/member bindings. It is the reserved T11 projection seam, not a progression implementation.
3. Register `startHandler` for `activity.start`, `openHandler` for `combat.open`, and `actionHandler` for `combat.act` on the same injected dispatcher. Do not also register the campaign's uncoordinated start handler.
4. Starting a combat preflights the roster and commits the campaign activity plus an **opening** encounter (revision 0). Submit `combat.open` with `{}` to that encounter to resolve initialization. This separate logical initialization command has its own real causation ID; it is not a fabricated player action. If opening automatically defeats the party, T3 defeat is committed in that same opening transition.
5. Present `controller.view().battle` once non-null. Submit `combat.act` with `{ action: BattleCommand }`, targeting owner `encounter`, the current instance ID and expected revision. Each accepted open/action increments encounter revision once.

The campaign start still targets owner `campaign` and its revision. Definition IDs remain in snapshot v1; runtime encounter IDs are `${activityInstanceId}.encounter` in controller views/fact envelopes. Screen disposal and controller disposal do not complete or cancel a logical activity.

## Continuity and rejection

| Boundary | Invariant |
| --- | --- |
| Roster | Exactly one explicit mapping for every supplied ally. Remove only permanently dead mapped sheets; retain supplied positions/gaps. Never substitute a replacement. Zero eligible allies reject before campaign start. |
| Resources | Require existing sheets and complete finite/unlimited ledgers, including dead sheets. Check HP, configured maxima, remaining values, equipped IDs and uniqueness. No silent initialization or recharge. |
| Encounter | Construct through `createEncounter`, filter limits to equipped abilities, then `createConditionCombat` with carried HP and sheet-keyed uses. Automatic turns use the original session APIs. |
| Closure | Keep actual HP, spent uses and deaths. Remove temporary poisoned/stunned/prone conditions only at integrated closure; no outside-combat tick. Victory never heals. |
| Death | Only engine-confirmed dead mapped allies go through T3 `prepareResult`, preserving its identity/provenance merge validation. This engine only confirms ally death during finalization, so no mid-encounter death port was needed. Downed is not permanent death. |
| Failure | Invalid actions and blocked candidates discard all candidate state/facts, including RNG/uses and automatic transitions. Duplicate/stale commands are rejected by T12. No progress or fabricated terminal outcome. |

`controller.resources()` is the last committed **between-encounter** resource ledger; while combat is active, its battle snapshot owns current HP/uses/downed state. On actual closure the ledger, encounter and T3 result commit synchronously before subscribers run. There is no persistence claim.

## Facts and checkpoints

The opt-in `openBattleWithFacts` / `performBattleActionWithFacts` APIs share the legacy session executor. Old APIs and `BattleView` shapes are unchanged. Their private collector calls no subscriber during resolution. `combat.transition` wraps each isolated typed `BattleFact` with runtime encounter ID, definition ID and explicit bindings; T12 supplies ordered sequence/causation metadata.

- Turn start is recorded immediately after successful `beginCombatTurn`, followed by actual poison HP deltas without an invented poison source.
- Action resolution records actual player/enemy/heal/multiattack metadata, or explicit rescue/pass/enemy idle. Stunned/nonliving skips produce turn boundaries, not fake actions.
- HP loss is the immediate boundary delta, **not** rolled damage. Ordered attack metadata contains only executed attacks. Status application/expiry is observed at action/turn boundaries; no per-hit status ordering is inferred.
- End-turn deltas and the turn-ended fact follow successful `endCombatTurn`. Terminal finalization records confirmed status changes. Integrated temporary-condition removal precedes `encounter.completed`; T3 completion/death facts follow the combat facts in the same committed batch.

These are observation checkpoints only. T13 interruptible objective effects, pause/resume and global-round clocks are not implemented. Failing or absent subscribers cannot decide results.

## Verification

Focused: `npm test -- tests/battleSession.test.ts tests/spellCharges.test.ts tests/battleFacts.test.ts tests/campaignBattle.test.ts`.
Browser lifetime coverage lives in `tests/browser/battleLifecycle.e2e.ts`; see `web/app/README.md`. Automated functional success does not constitute visual approval.
