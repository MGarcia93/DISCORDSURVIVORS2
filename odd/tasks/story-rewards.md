# Story rewards and inventory facts

Objective: execute the authored `grantReward` story effects so story items (Redbrand key) and shared consumable grants (vitality potion) reach persisted campaign state and authored conditions. Branch: `master` (local, no push); delivery: `ask-on-risk`; runner: Vitest (`npx vitest run`), web typecheck (`npm run typecheck:web`) and Playwright for the party inventory.

## Specs

- S1 — User request: "vamos aparte de eso" / "dale igual no habia un plan de implementacion". Execute the authored `grantReward` effects: parameters `itemId` become persisted story inventory items, and consumable reward keys add shared consumable stock to the party inventory. Generic implementation driven by the consumable catalog, no document ids in engine code.
- S2 — `StoryContext.inventory` reflects persisted story inventory facts so authored conditions work. Acceptance: after `c2.s3.step2` victory (`grantReward { itemId: "llave_redbrands" }`) the branches in `c2.s3.step5` and `c2.s3.step6` resolve "contains llave_redbrands"; before that step they resolve the missing-key branch.
- S3 — Consumable grants add stock to the run's shared inventory at the activity transition and persist through the campaign snapshot. Acceptance: `c4.s2.step2` (`grantReward { potionOfVitality: 1 }`) adds one vitality potion to the party inventory exactly once, including after reload; it must not re-grant on later load/resolution.
- S4 — Effects are applied at their authored points without leaking pending flags into later steps: activity outcome effects and trigger effects (story result flags), entry/check/branch effects collected for the activity before/after scenes, option effects, and scene effects for events. Currency-only parameters (`copper`, `silver`, `electrum`, `gold`, `diamonds`, `coins`, `pipeStaysWithMormesk`) and unsupported effect commands remain safe no-ops (no invented economy).
- S5 — Tests and docs: focused unit tests for effect encoding, story context inventory, controller inventory grants and the key/vitality flows; story fixture tests and party browser test stay green; existing suite only known M03 failure.

## Tasks

- T1 [S1,S2,S4] complete — `src/integration/storyCampaign.ts` converts `grantReward` into generic `inventory.party.items.<id>` flags (parameter `itemId` + catalog `rewardKey` → consumable id), threadable through scene/activity/option/trigger/choice-outcome loaders; `web/consumables.ts` declares `rewardKey: 'potionOfVitality'`; `web/app/storyCampaign.ts` passes the mapping; `web/app/storyContext.ts#storyInventoryFromFlags` builds `StoryContext.inventory`.
- T2 [S3,S4] complete — `createEncounterController` exposes `addInventory`; `web/app/app.ts` grants consumables once per transition (`resolveActivity`, battle finish paths), merges authored before-scene flags into battle result flags, and clears pending flags on map/rest to prevent leakage. Route: inline. Commit: pending.
- T3 [S5] complete — `tests/storyRewards.test.ts`, `tests/storyContext.test.ts`, `tests/tacticalEncounterController.test.ts`: unit suite 1034 pass with only known M03 failure; `npm run typecheck:web` clean; browser `appShell`/`campaignSaves`/`partyScreen` 23 passed. Route: inline. Commit: pending.

## Log

- L1 — User: "dale igual no habia un plan de implementacion" after the audit of pending T14 leftovers (ungranted story rewards: `llave_redbrands`, `potionOfVitality`; `context.inventory` always empty). Created this plan before source edits.
- L2 — After a pause/correction (user asked whether an implementation plan existed; also docs were updated 2026-12-24 as `07_DECISIONES_ABIERTAS.md` etc.) user said "sigamos" and T1–T3 were completed. Currency-only rewards (`c4.s2.step2` copper/electrum, `c4.s1.step5` coins, `c4.s2.step5` diamonds) stay ignored; no economy system was invented. After-combat choice-option grants remain untested (none authored). Evidence: `npx vitest run` 1034 passed, only pre-existing M03 failure; `npm run typecheck:web`; Playwright 23 passed. `npm run typecheck` shows only baseline errors outside touched files.
