# Tactical battle presentation

`web/tactical/screen.ts` is the only battle presentation. `createTacticalBattleScreen({ host, initial, submit, restart? })`
returns `{ update(view), commentsHost, dispose() }`. It owns its markup, styles, canvases,
animation frames and timers; it never reads game rules or document-wide element IDs.

- `submit(command)` invokes the injected owner (the encounter dispatcher or the demo adapter) and
  returns a `TacticalBattleView` plus optional facts. Rendering never authorizes a result.
- `update(view)` replaces the read model; a disposed screen ignores it.
- `dispose()` aborts listeners, cancels RAF/timers and removes its own subtree.
- The campaign shell mounts it in `#battle-view`; there is no standalone battle page.

The legacy slot battle screen, its Phaser scene, its standalone page and their browser tests were
removed once every campaign fixture moved to content schema v2 and the tactical board. The slot
combat domain and the console harness remain for the domain layer.

Browser proof: `npm run test:browser -- tests/browser/tacticalCampaign.e2e.ts`.
Campaign flows drive the board through `tests/browser/tacticalPlay.ts`.

### Asset preloading and loading gate

Presentation images load through `web/assets/imageCache.ts`, which keeps one decoded
`HTMLImageElement` per URL. `web/assets/manifest.ts` lists the images each screen
needs: a small core set at boot (menu art, portraits, cinematic sheets), the map
background before the map opens, party/prologue/finale sheets before their screens,
and one battle's painted map, atlas, combatant sheets and equipped ability sheets.
Unrelated catalog sprite libraries are never requested when a battle opens.

`awaitAssets` in `web/assets/loadingOverlay.ts` shows a full-screen progress gate only
while a required image is still loading or decoding; ready assets skip it. Screen
openers await their manifest before mounting so fallback art never flashes during a
transition. Unit coverage lives in `tests/assetPreload.test.ts`; the browser gate is
covered by `tests/browser/assetPreloading.e2e.ts`.

## Application shell (T15)

`web/shell.html` boots a development-only composition root; `web/app/*` owns it:

- `shell.ts` keeps exactly one active screen, a shared title/Menu bar and an alert line.
  `show(screen)` disposes the previous screen; `dispose()` aborts listeners and the
  active screen. It owns navigation lifetime only.
- `menuScreen.ts` offers the story entry by default. Development fixtures stay out of the product
  menu and load only with `?fixtures=dev`, in a separate chunk (`fixtures.ts`).
- `flow.ts` maps supported activity kinds to a screen (`event` → dialogue,
  `combat`/`boss` → battle, `rest`/`special` → unimplemented) and produces the result
  title/detail. It is pure and unit-tested.
- `app.ts` composes the existing owners: T3 campaign owner, T12 dispatcher, T4 encounter
  controller/adapter, T7 narrative player and the T4/T5/T7 screens. It requests
  `activity.start`, opens `combat.open`, routes the active activity, and coordinates a
  dialogue choice proposal with the campaign owner before committing the narrative
  cursor. Event completion uses the campaign coordinator result.
- `fixtures.ts` holds the development fixtures only (event → content-v2 tactical combat → event,
  with conditional debrief text). It loads exclusively with `?fixtures=dev`, in its own chunk.
- `storyCampaign.ts` composes the whole authored campaign from the generated story index
  (`src/story/storyIndex.ts`, produced by `npm run story:index`). Steps, activity types, bindings,
  stages and inter-stage routes come from that metadata plus `stageTransitions`; documents and
  scenes still load on demand, and combat nodes without authored content stay explicitly blocked.

The campaign shell mounts the tactical component in `#battle-view`; there is no embedded legacy
battle markup and no retry control.

Circuit: menu → map → dialogue/choice → map → ordinary combat → result → map →
dialogue → completion. Defeat ends the run, shows an honest result and returns to the
failed map with the deferred-dialogue message. The Menu bar abandons the in-memory run;
it is visible on the menu and map only and hidden while an activity or result is on
screen. Objectives, progression and real-story integration remain deferred.

The map opens at the illustrated chapter overview. Enter the current stage to see
its left-to-right step route; **Chapter map** goes back without changing progress.
Same-stage returns retain detail, a stage change returns to the overview, and loads
always open the overview. The selection belongs to the in-memory run, never the save
payload. Terminal-stage inspection does not replay activities. Terrain is generic
presentation cartography, not finalized canonical geography.

### First authored stage (provisional combat)

Choose **La emboscada del camino (prototype combat)**, enter the stage from the
chapter map, then select each available step. This separate integration uses the
six authored Stage 1 documents without rewriting their text:

1. Travel event.
2. Three encounters, each with its authored opening and victory aftermath.
3. Hut exploration, including the authored Perception result of 4 (not a random check).
4. Rest setup → explicit confirmation → authored completion → next-stage overview.

Combat still uses the unchanged `test-4v2` data: four test allies and two test enemies,
not the authored four-goblin opening or final character kits. Reactive barks, rewards,
checks requiring unsupported mechanics and production balancing remain pending.
The warning in the map and scene header identifies these limits. No new numbers,
character art, dice rules, flags or inventory effects are invented.

The Stage 2 checkpoint is unlocked and saved but **not playable in this integration**.
Selecting its entry reports that continuation is not integrated without starting or
completing an activity. Its structural terminal is a harness-only sentinel, not an
authored campaign ending; Stage 2 flags/routes and reconstructed text remain pending.

Story modules load only when their scene is needed. Opening/prelude playback never
completes the activity. Victory saves at the existing committed battle boundary;
**Return to map** plays the victory aftermath before returning. Confirming rest saves
once, then plays completion. Reload resumes the saved node boundary rather than an
interrupted dialogue cursor or a missing battle result. A failed load preserves the
last boundary and offers return to menu; late loads from replaced runs are ignored.
Authored scene presence is independent of combat-sheet death; the existing first-death
playback still precedes the live result, and dead sheets do not recover at rest.

Verification:
`npm test -- tests/firstStage.test.ts tests/storyChapter01.test.ts tests/storyConversion.test.ts`
and `npm run test:browser -- tests/browser/firstStage.e2e.ts`.

### Rest acceptance fixture

Choose **Fixture stage rest** to test combat → confirmed rest → next-stage combat. Rest confirmation restores all surviving HP and limited uses before enabling the next stage. Dead sheets remain dead; opening the screen, victory, stage entry and load do not recover anything. There are no short/long-rest or Hit Dice mechanics.

**Return to menu without resting** retains the last boundary save. Load it to resume before the unconfirmed rest. Confirmation commits progress and resources together, then uses the existing slot-bound autosave. Errors remain visible. The committed rest resolution prevents duplicate recovery after reload; old or double confirmation controls cannot affect a later screen/run.

See [`src/rest/README.md`](../../src/rest/README.md) for ownership, command payload and verification. Original A/B fixture definitions and saves are unchanged.

### Three campaign save slots

The fixture shell has exactly three independent browser-local slots. Select a slot and start either fixture, or load a compatible occupied slot. Starting a new run in an occupied slot requires explicit replacement confirmation; cancel preserves its bytes. Corrupt and incompatible slots remain visible and can only be replaced through that confirmation. There is no delete, migration or cloud operation.

Autosave writes the run-bound slot only: initial ready state, committed event closure, committed battle closure (including opening defeat), and terminal completion/defeat. Selecting another slot never retargets that run. Starting activities, acting, rendering, navigating and closing the page do not save mid-activity. Reloading resumes the last boundary, not a dialogue cursor or battle turn.

Version 1 campaign snapshots store the owner's progress and private activity ordinal, current controller HP/use/death resources and narrative consumption. Trusted fixture definitions and callbacks are resolved by content identity/revision, not serialized or replayed. Loading builds a validated detached runtime before replacement; it never heals or resurrects. Standalone combat snapshots/files are unchanged.

Storage errors remain visible in the shared alert across navigation. Writes check the previously observed slot bytes and refuse a changed slot rather than overwrite another tab's intervening save. This is an optimistic check, not a cross-tab locking protocol. Browser-local storage is not a backup; clearing site data removes it.

Focused persistence checks: `npm test -- tests/campaignCheckpoint.test.ts tests/campaignSnapshot.test.ts tests/campaignStorage.test.ts`; browser reload/isolation checks: `npm run test:browser -- tests/browser/campaignSaves.e2e.ts`.

Verification:

```sh
npm test -- tests/appFlow.test.ts
npm test
npm run typecheck:web
npm run build:web
npm run test:browser -- tests/browser/appShell.e2e.ts tests/browser/dialogue.e2e.ts tests/browser/campaignMap.e2e.ts tests/browser/tacticalCampaign.e2e.ts
```

Functional tests do not constitute visual approval.

## Try the development circuit

Menu, map, dialogue, rest and result now share a full-height, edge-to-edge game frame.
Text and controls keep readable interior widths; long screens scroll inside the frame.
The horizontal route atlas connects actual chapter nodes from left to right, including existing forks across stages,
without inventing new choices or changing which node the campaign owner permits.

Run `npm run dev`, then open `/shell.html` on the local URL Vite prints. A/B exercise map, dialogue/choice, ordinary combat and three-slot saving. **Fixture stage rest** exercises full recovery before next-stage combat. These are development fixtures, not the authored campaign; T10 integrates the real first stage after its bindings are reviewed. Progression and custom objectives are separate work.

## Battle comments and warnings

**Fixture battle comments** demonstrates the T9 read-only subscriber. A separate bounded overlay reacts to committed `combat.transition` facts; no log parsing, combat core/controller or shared battle HUD changes are needed. Other fixtures do not enable the subscriber.

Rules select exact fact type, optional actor/target/ability/action kind and an explicit member speaker. `combatant` speakers require a living sheet and a currently living combat actor; `participant` speakers require presence but may have a dead sheet. Eligibility is evaluated against the final committed batch, not a fabricated intermediate history, and checked again before/while displaying queued lines. No canonical first-death scene is selected automatically.

The transient queue defaults to four lines (configurable 1–32); up to 100 rules each allow 1–100 occurrences per encounter. Stream/encounter/activity binding and monotonic sequence prevent duplicate or old events. Opening events buffer before mounting; a terminal opening discards them. Queue state is neither saved nor replayed on load. Repetition bounds reset for a new encounter.

**Pause comments** pauses only presentation/queue consumption. Combat actions and logical advancement continue; reading time never becomes objective time. **Next comment** skips the visible line; normal lines advance after six seconds. Existing result timing is unchanged and may discard remaining banter. There is no logical pause/resume command or first-death timing decision here (D10 stays open).

Disposal removes the overlay, listeners and timers; run replacement also unsubscribes and disposes its consumer. Observer errors/rejections never change committed commands, RNG, resources, progress or outcomes. Tests compare absent/active/throwing/rejecting consumers through victory and defeat.

Focused checks: `npm test -- tests/battleDialogue.test.ts tests/battleDialogue.integration.test.ts`; browser: `npm run test:browser -- tests/browser/battleDialogue.e2e.ts`.

## First-death integration (T10, partial)

Choose **First-death integration (prototype combat)** in `/shell.html`. This separate acceptance route reuses the rest fixture's unchanged combat data; it is not the real Stage 1 or production balance. T16 tracks numeric adaptation and tuning separately.

The optional `firstDeath` binding loads the authored scene only after committed campaign deaths exist. Falling during combat does not trigger it: the existing rescue window remains intact. All five authored scene sequences play after battle closure and before the live result, without completing another campaign activity or changing resources. The title identifies the first recorded dead sheet; authored dialogue and continuing Discord speakers are preserved.

Consumption is saved only after reading finishes. Reloading an interrupted scene offers it again from the beginning; completed playback stays consumed. Loading then returns to the existing map-on-load path, because campaign saves do not contain the previous battle result. Live completion returns to the original victory/defeat result. Detached controls and late loading from a replaced run are ignored. Save failures remain visible and may cause replay after reload; no durable-consumption claim is made after a failed write.

The authoring types live in browser-safe `src/story/storyDocument.ts`; the existing `storyContract.ts` type exports remain compatible, while source hashing/validation stays outside the browser dependency graph. No authored source blocks or combat algorithms are changed.

Checks: `npm test -- tests/firstDeathScene.test.ts tests/deathScene.test.ts`; `npm run test:browser -- tests/browser/firstDeath.e2e.ts`. The real first-stage circuit and production content bindings remain pending; this fixture does not complete T10.
