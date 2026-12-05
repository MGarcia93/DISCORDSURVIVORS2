# Stage 2 authored combat content
Objective: give every combat node of authored Stage 2 (`c1.s2`) a map and an encounter, using the existing enemy roster. Balance stays provisional (T16). Runner: Vitest, TypeScript, Vite.

## Specs
- S1: "vamos a crear todos los mapas necesarios y combates asi nos olvidamos de eso". Author the maps and encounters Stage 2 needs so its combat nodes stop being blocked.
- S2: reuse the authored enemy definitions (`goblin`, `goblin-archer`, `wolf`, `goblin-guard`); no invented stat blocks. Maps may be reused, but new terrain must match the authored scene (trail, roots, wide path, cave mouth).
- S3: balance is provisional until T16; the acceptance here is structural (valid map, valid cells, composition with the default party), not final difficulty.

## Tasks
- T1 [S1,S2] complete: four forest/cave maps `data/maps/c1/{trail-bend,root-clearing,wide-path,cave-mouth}.json`, materials and props taken from the existing `forest`/`cave` packs.
- T2 [S1,S2] complete: `data/encounters/c1-stage2.json` with `c1-s2-sentinels` (goblin + archer), `c1-s2-wolves` (2 goblins + 2 wolves), `c1-s2-patrol` (guard + 2 goblins + archer), `c1-s2-guards` (guard + goblin + archer); ally slots reuse the standard four cells.
- T3 [S1] complete: the four activity bindings in `c1.s2.step{2,3,5,6}` moved from `pending` to `specified`; `npm run story:index` regenerated the index (revision `c2f6ebffa3932c63`).
- T4 [S1–S3] complete: `tests/stage2Content.test.ts` proves every Stage 2 combat has an authored setup and composes with the default party and cells; full unit 106 files/891 tests, both typechecks, core/web builds and `git diff --check` pass.

## Log
- L1 (2026-12-04): User: "vamos a crear todos los mapas necesarios y combates asi nos olvidamos de eso", after confirming the tiles and the existing enemy roster.
- L2: Scope was Stage 2 (four encounters, not seven: step 4 is a trap event and step 7 a rest). The following session extended the same pattern to every remaining combat node; see `odd/tasks/campaign-combat-content.md`.
- L3: Maps use only existing pack materials/props; `storyBattles.ts` now merges both encounter files and loads the seven maps. `storyBattleLoot` was restricted to stage-one encounters because only those authored chests include inspect checks.
- L4: Verification is structural. No browser circuit reaches Stage 2 without clearing Stage 1, and the existing full-circuit browser test is already stale (see `odd/tasks/story-campaign-loader.md`). Final numeric tuning belongs to T16.
