# Embedded story combats and continuation parts

Objective: run the authored conditional and sequential combats of chapter 3 inside the same node, as the story intends. Branch: `master` (local); delivery: `ask-on-risk`; runner: Vitest, `typecheck:web`, Playwright.

## Specs

- S1 — User: "es el mismo nodo solo que muestra otro diálogo y no entra o directamente entra y sale, no son 2 nodos distintos". A node with a conditional combat keeps a single map node: success/declined options skip the fight (resolved as escaped), failing options or attacking start the node's battle; authored checks must point to the combat on failure (c3.s1.step6, c3.s2.step1, c3.s2.step2).
- S2 — Sequential authored combats in one node (`c3.s3a.step2`: 3 ash zombies → dialogue → 2 giant spiders) stay one map node with hidden continuation parts (`<doc>.part2`), auto-continued by the app without showing a second map node.
- S3 — Encounters use existing enemies/maps only: `c3-s1-explorers` (north-road), `c3-s2-entry` (castle-entry), `c3-s3a-spiders` (thundertree-crossing); `c3-s3a-ruins` now matches the authored 3 zombies.
- S4 — Story index, graph, scene/effect/trigger loaders, campaign map and tests support the new primary-activity rule (skip exploration markers) and part steps.

## Tasks

- T1 complete — TS docs: bindings specified, failure outcomes reference combat, branch choices; `scripts/generate-story-index.mjs` + `src/story/storyIndex.ts` with primary activity and part rows; `storyIndex.test.ts` updated.
- T2 complete — `src/integration/storyCampaign.ts`: primary activity selection, base/part scene owner parsing, entry window segmentation, part step derivation, silent choice outcomes still carry `startsActivity`.
- T3 complete — data encounters added/fixed; `web/campaign/mapModel.ts` hides part nodes; `web/app/app.ts` auto-continues available part steps and handles silent outcomes.
- T4 complete — tests: `tests/storyConditionalCombats.test.ts`, updated counts in campaignContent/balance/chapter34/devMapLabels/firstStage. Full vitest 1037 pass (only known M03 failure), web typecheck/build clean, browser campaignMap/campaignMapPreview 9/9.

## Log

- L1 — User authorized fixing the C3 conditional/sequential combats in place ("dale"); implemented same-node skip/fight and continuation parts without inventing new story text.
