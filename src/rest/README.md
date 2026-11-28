# Confirmed stage-rest recovery

Confirming an explicit rest fully restores living sheets' HP and all finite ability uses. Unlimited uses and dead sheets stay unchanged. This is the approved DS2 simplification, not literal D&D short/long rest rules. No Hit Dice, class recharge policies, resurrection, progression or preparation settings are introduced.

## Ownership

- `prepareRestRecovery(resources, deaths)` validates and prepares an isolated `RunResources` projection. It does not publish state, initialize sheets or open combat.
- The existing encounter/resource coordinator registers `rest.confirm` with payload `{ activityInstanceId }`, targeting the campaign instance and expected revision. A trusted rest registry must resolve the active rest definition.
- The handler prepares recovery and the campaign's existing `prepareResult(completed)` transition together. Commit checks the original lifetime/state, then publishes both. Preparation failure, wrong identity/revision, a missing registry, duplicate confirmation or disposal never partially recovers resources.
- The campaign's committed rest resolution is the durable one-time marker. No additional recovery happens on victory, stage entry, opening a rest, displaying a summary or loading a checkpoint.

## Browser and persistence

The shell presents current resources and explicit confirmation. “Return to menu without resting” discards the in-memory activity without changing the prior boundary save. Loading that save offers the rest again. A confirmed rest saves the recovered resources and next-stage progress through the existing T6 slot adapter; loading it does not replay recovery. Storage failures remain visible and retain the prior saved bytes.

The separate `app-rest` development fixture demonstrates combat → rest confirmation → next-stage combat. Original A/B definitions, revisions, standalone combat and combat snapshots remain unchanged.

Checks: `npm test -- tests/restRecovery.test.ts tests/appFlow.test.ts tests/campaignBattle.test.ts tests/campaignSnapshot.test.ts` and `npm run test:browser -- tests/browser/rest.e2e.ts`.
