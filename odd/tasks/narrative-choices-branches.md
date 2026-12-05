# Narrative branches and choices (T14, first slice)
Objective: make the authored conditional lines and player choices actually appear instead of being dropped. Choices and effects that change routes remain a later slice.

## Specs
- S1: "dale" after the user asked whether playing today shows all dialogues. Today many scenes were empty and choice steps were invisible.
- S2 (plan T14): choice/route consistency with no missing fallback blocking progress; authored branches must render from the live flags; unresolved conditions stay explicit, never invented.
- S3: save behavior stays standard checkpoint (completed activities and map boundaries); a choice is committed to the campaign but mid-activity progress is not autosaved.

## Tasks
- T1 [S1,S2] complete: `createStageSceneLoader` renders `branch` cues as line steps carrying their authored `when` predicate (then/else, including nested sequences); pending conditions are skipped rather than guessed.
- T2 [S1,S2] complete: `choice` cues become the final scene step with their labels and conditions. The generated story index now carries each choice's option ids, the story fixture exposes that catalog, and `saveContext` merges it so a saved choice decodes. `playStoryScene` commits the choice through the campaign owner and continues.
- T3 [S1–S3] complete: `tests/storyChoices.test.ts` proves the patrol choice and a conditional branch; the all-scenes test now accepts choices. Unit 110 files/905 tests, both typechecks, core/web builds and `git diff --check` pass.

## Second slice (same document)
- Effects: authored `setFlag` cues are collected for a scene and for each choice option. Scene effects ride the next activity result transition (`prepareResult` now accepts `flags`, validates scalars and merges them before route evaluation); option effects ride the choice transition. `prepareResult` keeps one transition per result, so the checkpoint revision formula is unchanged.
- Post-choice content: a chosen option's `blocks` plus scene/check sequence builds a follow-up `NarrativeScene`; the app plays it before continuing the activity.
- Evidence: `tests/campaignEffects.test.ts`, the follow-up case in `tests/storyChoices.test.ts`, 111 files/909 tests, typechecks, builds and `git diff --check` pass.

## Third slice — dispatcher (architecture correction)
- `CampaignCommands` now declares `choice.resolve` and `activity.resolve`. The app registers campaign handlers on the existing dispatcher, so narrative choices and event results travel through the command queue like combat and rest.
- The story effect reader supplies flags inside the command payload; the campaign owner validates and commits them in the same transition. The app no longer calls `prepareChoice`/`prepareResult` directly.
- The dialogue presenter callbacks are async-capable (`advance`/`choose` may return a promise); the click and skip flows await the queue.
- Evidence: 17 selected browser cases (dev dialogue choices, campaign saves, progression) and 111 files/909 unit tests pass; both typechecks, builds and `git diff --check` pass.

## Check execution and live context
- The engine owns the check resolution: `src/combat/skillCheck.ts` (`resolveSkillCheck`, d20 + modifier vs DC) returns success/roll/total and knows no story or outcome. The story layer supplies the DC/seed and the authored outcome presentation.
- Each check's DC is authored inline on its own cue (`dc`) in the story document, with a value chosen for that scene; there is no cross-document DC table. The runtime reads `cue.dc`. `data/story/checks.json` was deleted. The party d20 modifier (+3) stays an engine-side default and is never part of the story DC.
- The roll is seeded from the run instance plus scene id, so a reload cannot reroll the same check. The authored success/failure outcome blocks and their effects are selected from the result; the investigate trap branch now sets `cragmaw_trampa_resultado` correctly.
- `createChoiceOutcomeLoader` reports `startsActivity`: true when the selected outcome's sequence includes an authored activity cue. The app uses that generic conditional: a combat step whose chosen outcome does not start an activity resolves as `escaped` (no encounter opened); an outcome that includes the activity opens the battle. No story flag name is read by the engine.
- `buildStoryContext` (`web/app/storyContext.ts`) builds members/actors from the live party, reserves, HP and deaths, including the `jhony` alias; flags, results and consumed scenes come from the campaign run. It is used by prologue, dialogue, outcome and death scenes.
- Evidence: `tests/skillCheck.test.ts` covers the engine, `tests/storyChecks.test.ts` proves both outcomes occur and the same seed is deterministic, and `tests/storyContext.test.ts` proves members/actors come from the saved run. 114 files/915 tests, typechecks, builds and `git diff --check` pass.

## Combat result effects and barks
- The encounter controller now accepts a story `resultFlags(activity)` hook. When a battle finishes, the story layer supplies the step's activity-outcome effects and the controller passes them to `campaign.prepareResult` in the same transition, so flags stay atomic with the result. `createStoryEffectLoader.activity` reads those effects.
- `createStoryTriggerLoader` exposes the authored `trigger` cues with their live conditions and rendered lines. `createStoryBarks` subscribes to the existing `combat.transition` facts, maps them to `StoryEvent`, evaluates the authored condition and queues the authored lines in the battle-comments overlay. No combat authority is touched.
- The `negro-bow` bark is authored and fires on a Negro `bow-shot`: its condition reads the member's `combatActorId` and the fact's `abilityId`. Other Stage 2 barks remain pending because their events (block, prone, horn) are not emitted or their conditions are still `pending`.
- Evidence: `tests/storyBarks.test.ts` (fires on bow-shot, ignores another ability) and the activity-effect assertion. 115 files/918 tests, typechecks, builds and `git diff --check` pass.

## Battle dialogue facts
- Combat already uses the dispatcher: `combat.act` → encounter controller commits `combat.transition` facts → dispatcher publishes → the app's subscription feeds `createBattleDialogue` and the overlay. A miss (`action.resolved` with `hit:false`) or an escape (`encounter.completed`/`activity.completed` with `escaped`) is available as a fact today.
- The missing piece is the story trigger listener: authored `trigger` cues are not loaded/evaluated, and their Stage 2 conditions are `op: pending`. Without a resolved condition there is nothing to fire. Setting a flag from a battle fact would be another listener on the same stream, subject to the same authoring gaps.

## Remaining (not this slice)
- Battle barks are wired for authored conditions; the remaining Stage 2 triggers still need their event/tag vocabulary (block, prone, horn) or their conditions authored.
- Conditional branch effects are skipped: only unconditional scene effects and choice-option sequence effects are executed, to avoid setting both branch sides.
- Campaign routes and encounter rules do not branch from flags/choices yet.
- Effects in before/after combat scenes are collected but only applied when the activity result transition accepts them; a combat result does not yet carry them.
- Unsupported effect commands (grantReward, exchangeInventory, selectRoute, recordChoice, etc.) remain explicit no-ops.
- The stealth success now skips the encounter and resolves the step as `escaped`; the failure opens the battle. Every check now carries its own authored `dc`; the legacy `binding: pending` remains inert authoring metadata.
- All 40 authored checks carry an inline DC (3x12, 10x13, 18x14, 9x15). The removed `data/story/checks.json` table no longer exists.

## Log
- L11 (2026-12-05): User: "si igual fiate si no se puede hacer con algo que tenemos". Checked existing assets: `nezznar-darkness` exists, so darkness now keys off that real ability. The engine already knows the alive-enemy count, so `actor.defeated` now carries `actorDefinitionId` and `lastEnemy`; Brughor-last is authored from it and the Chapter 3 guard test is updated. Horn (goblin only has weapon-strike/shield-bash) and Glasstaff shield (arcane-bolt/glasstaff-blast/arcane-burst) cannot be done without new content/status, so they stay pending. 201 authored / 5 pending. 116 files/924 tests, both typechecks, both builds and `git diff --check` pass.
- L10 (2026-12-05): User: "SI". Hooked the 7 order/threat/darkness barks to enemy action events (`action.resolved` by a non-member). Added an engine `actor.bloodied` fact emitted when an actor crosses half health (scaled from `maxHp`, in `BattleFacts.delta`), mapped it in `storyBarks`, and authored the Venomfang retreat trigger from it (enemy-only). Updated the Chapter 3 guard test and added `tests/battleFacts.test.ts`. Now 200 authored / 6 pending: 4 horn (no horn action exists), 1 Glasstaff shield, 1 Brughor last-enemy count. 116 files/923 tests, both typechecks, both builds and `git diff --check` pass.
- L9 (2026-12-05): User correction: "PERO ESO ENTRA EN LOS EVENTOS DE GOLPE". Correct: a blocked/parried attack arrives as `action.resolved` with `hit:false`, so block/cover barks are authorable from the hit events. Authored the 8 pending block/cover conditions (Solago block = enemy attack on Solago that missed; shield goblin = a member attack that missed). Now 192 authored / 14 pending. The 14 are only: 4 horn (no horn ability), 4 orders (no order action), 2 threat (no threat action), 1 Glasstaff shield, 1 Nezznar darkness (no ability), 1 Venomfang HP retreat, 1 Brughor last-enemy count. The last two are explicitly protected as pending by tests. 115 files/921 tests, both typechecks, both builds and `git diff --check` pass.
- L8 (2026-12-05): Continued the bark authoring through Chapters 2-4: 22 in Chapter 2, 84 in Chapter 3, 39 in Chapter 4 (plus a pre-existing one), and corrected the spider immobilize from `prone` to `stunned` because `web-shot` applies stun. Across all chapters 184 trigger conditions are now authored and 22 remain pending only for facts the engine does not emit: 5 Solago block, 3 horn (C1/C3), 3 orders (C2), 3 cover/threat, 1 Venomfang HP retreat, 1 Brughor last-enemy count, 1 Nezznar darkness. 115 files/920 tests, both typechecks, both builds and `git diff --check` pass.
- L7 (2026-12-05): User: "dale" to author only the barks the engine can already detect and leave block/cover/horn silent. Verified that choice `next` routes and activity bindings are inert (0 blocked combats), so only barks matter. Extended `StoryEvent.actor.defeated` with `sourceActorId` (forwarded from `BattleFact`), authored 28 Chapter 1 trigger conditions (killer, ability, damage threshold, prone, Maxi/papasito prefixes), switched the Papafrita fury triggers from `status.applied` to `action.resolved`/`papafrita-berserk`, and left 7 pending because the fact does not exist (3 block/cover, 3 horn, 1 threat). 115 files/920 tests, both typechecks, both builds and `git diff --check` pass.
- L6 (2026-12-05): User correction: "porque todo tiene que ser generico no se que parte no entendes y quieres seguir acoplado" / "si se necesita algo que no pueda ser [generico], bueno, pero que sea por historia". The blanket 12/13 `data/story/checks.json` was rejected: values must be authored per check in the story, not in a cross-document generic table. Removed the table, added a required `dc` to the check cue contract, and authored a scene-specific DC on all 40 checks. `data/story/checks.json` deleted. 115 files/918 tests, both typechecks, both builds and `git diff --check` pass.
- L1 (2026-12-05): User: "dale" to T14 after asking about all dialogues.
- L2: Implemented branch lines with `when` and menu-style choice steps. Because the narrative contract requires a condition on every non-final option, unconditional menu entries use an always-true predicate; the final option stays the fallback.
- L3: The choice catalog is generated into `src/story/storyIndex.ts` (revision `a9fc680a92d7dd97`) and used by the fixture and save validation.
- L4 (second slice): implemented setFlag effects and the post-choice follow-up scene. `prepareResult` accepts scalar flags and merges them before route evaluation; choice options merge their effects into the choice transition. `createChoiceOutcomeLoader` builds the option's follow-up scene.
- L5: Battle barks remain blocked by authored `op: pending` conditions in the trigger cues; that is an authoring decision, not a renderer bug.
- Risk: item 3 (shared campaign result and narrative scene/choice contracts). Independent verifier not run for this slice.
