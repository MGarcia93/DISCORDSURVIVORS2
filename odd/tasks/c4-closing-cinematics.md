# c4 closing cinematics

Objective: play the two authored c4 closing stingers (Stage 1 tunnels and Stage 2 Nezznar chamber) as moving stage cinematics inside their existing dialogue scenes, activating only from their first camera line and reusing the existing stage/cue contract.

Branch: `feat/c4-closing-cinematics` (base `e86e0c3` master). Delivery: ask-on-risk. Runner: `npm run typecheck:web`, `npm test`, `npm run typecheck`.

## Specs

- S1: User: «la pregunta era si en alguno de los dialogo que ya existen quedaria una cinematica movil mejor» then «dale» to the proposal that starts with «los dos stingers de c4». Implement the two c4 closing stingers (`c4.s1.step5.before` and `c4.s2.step5.before`) as moving cinematics; other candidate scenes are not changed.
- S2: The stage presentation replaces the static backdrop and portrait row only from the authored closing line (`c4.s1.step5.b0246`, `c4.s2.step5.b0344`). Earlier lines in the same scene keep the existing backdrop and portraits, and every ordinary dialogue scene without a registered stage plan stays unchanged.
- S3: `c4.s1.step5` closing choreography keeps the authored order and text: camera leaves the warehouse into dark tunnels, the Wave Echo rumble, the deeper room with three hunched figures moving among miner remains, one looking up, the three stopping, something catching their attention, and the screen darkening. Stage directions stay presentation, never new speech.
- S4: `c4.s2.step5` closing choreography keeps the authored order and text: camera withdraws from the Spell Forge through the tunnels to an ancient ceremonial hall (columns, cobwebs, table with maps), a drow figure leans over the documents, a spider descends from the ceiling, the camera approaches his face, and the screen darkens.
- S5: Reuse the existing `StagePlan`/cue contract and existing enemy sprite datasheets. No campaign state, save, flags, dialogue order or choices change; skip-action and manual advance keep working and never advance the held line.
- S6: Existing behaviour and tests keep passing; new focused tests cover plan registration, every cue line id resolving to a line of its loaded scene, prefixed stage activation, and enemy sheet preloading.

## Tasks

- T1 [S2,S5,S6] inline — complete. Commit `5461f9e`. Optional `StagePlan.startsAtLineId` in `web/cinematic/stage.ts`; `openDialogueScreen` keeps the static backdrop/portraits until that line and activates stage canvas, hidden-cast filtering and the draw loop from it; enemy `enemies/...` datasheets draw via `resolveSprite`/`drawSheetBody` and preload through `bodyUrlsFor`; `playStoryScene` passes `stagePlan` and preloads registered scenes. Risk: item 3 (shared dialogue presenter contract used by every dialogue screen and the prologue/finale).
- T2 [S3,S4,S5] inline — complete. Commits `118f630` (maps) and `5461f9e` (stage plans and registry). `web/cinematic/maps/mineTunnels.ts`, `spiderChamber.ts` and `campaignStages.ts` plans for `c4.s1.step5.before`/`c4.s2.step5.before`; all cues keyed to authored block ids from the closing line onward. Risk: none (presentation data and scenery only).
- T3 [S1,S2,S6] inline — complete. Commit `7241e80`. Unit `tests/cinematicCampaignStages.test.ts` (10 passed) and browser `tests/browser/stageActivation.e2e.ts` (passed); independent verifier found no blockers; real-scene browser probe observed painted stage, hidden cast, skip holding the line, no storage/context change. Risk: item 3 (same shared presenter).

## Log

L1. User original request (verbatim):

```text
che pregunta pusimos cinematica movil en el principio y en el final no hace falta en ningun otro lado ?
```

L2. User clarification (verbatim):

```text
la pregunta era si en alguno de los dialogo que ya existen quedaria una cinematica movil mejor
```

L3. User approval (verbatim):

```text
dale
```

L4. Explore audit ranked `c3.s3a.step4` Venomfang, `c3.s1.step2` bandits, `c3.s3b.step2` Wyvern Tor, `c1.s3.step5` Klarg, `c4.s2.step5` Nezznar stinger, `c4.s1.step5` tunnel stinger, `c4.s3.step1` temple and `c1.s1.step1` highway. Proposal offered the two c4 stingers as cheapest justified start; user approved. Verified both closing-cinematic cue block sets currently render at the end of the `.before` scene (`c4.s1.step5.before`/`c4.s2.step5.before`) after the rest summary, and both `.after` scenes are empty.

L5. Implemented T1–T3 inline. Mixed scenes now use `startsAtLineId` so only the closing segment is staged; stage maps for the mine tunnels (storage room, tunnel, deep chamber with ghouls) and the ceremonial hall (forge, tunnel, cobwebbed columns, table, Nezznar, descending giant spider) are painted on the existing pixel grid; enemy battle sprites render on the stage and preload with the scene. Browser probe at 1440×900 reviewed screenshots of both closing scenes without page errors; first probe showed ghouls visible before the chamber reveal, so the tunnel camera mark moved to `[1300, 560]`.
L6. Verification: `npm run typecheck:web` pass; `npm run build:web` pass; `npx vitest run tests/cinematicCampaignStages.test.ts` 10 passed; `npx playwright test tests/browser/stageActivation.e2e.ts tests/browser/dialogue.e2e.ts` 11 passed; `npm test` 1063 passed, 1 skipped, one pre-existing failure `tests/chapter1ImageMaps.test.ts` M03 reproducing at baseline master. Independent verifier found no blockers: S1–S6 met by probes, ordinary dialogue differential identical to baseline, skip holds the authored line, no save/flag/cursor change. Advisories fixed: browser test Vite URL literal no longer adds a root `typecheck` error. Delivery forecast ≈560 authored changed lines (over 400), so the chain strategy decision was pending before the first work-unit commit.
L7. User selected chain strategy `feature-branch-chain` on branch `feat/c4-closing-cinematics`. Work units: `118f630` (T2 maps), `5461f9e` (T1/T2 presenter contract, plans, registry), `7241e80` (T3 tests and task document), plus this doc-only follow-up. Slices: PR1 = `118f630`+`5461f9e`, PR2 = `7241e80`; tracker and child PRs are not created without user authorization.
L8. Native candidate assessment `gentle-ai review assess --cwd . --agent opencode --base-ref e86e0c3 --committed-only --json`: risk `medium`, changed_lines 607, `review_due` false (`under_budget`). No native review started under the current switch; delivery remains human-owned (no push or PR created).
L9. User asked «onjde lo veo». Dev preview: `web/dev/dialogues.ts` now passes `stagePlan: cinematicStages[scene.id]` and supports `?scene=<id>&line=<blockId>` to fast-forward to the authored line. Verified `/dev/dialogues.html?scene=c4.s2.step5.before&line=c4.s2.step5.b0344` through b0350 with no page errors. Risk: none (dev page only).
L10. User asked «pero yo tendriqa qu epoder ver todas las cinematicoas o no era asi?». The dev Cinematics page now lists every registered staged campaign scene (`cinematicStages` entries with `startsAtLineId`) under "Campaign cinematics" with a direct `&line=` link, and the story dialogue dev page shows a "Jump to cinematic" button for those scenes. `npx playwright test tests/browser/stageActivation.e2e.ts` 3 passed; `tests/browser/devHub.e2e.ts` has a pre-existing baseline failure (expects 4 prologue scenes, master already renders 6 including finale). Risk: none (dev pages and tests only).
