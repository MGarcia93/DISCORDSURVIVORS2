# M03 — Cragmaw reinforcement trail

Status: implemented; one focused check and desktop visual inspection completed under S21. User visual acceptance is not claimed.
Encounter: `c1-s1-reinforcements`; story binding: `c1.s1.step4`.

## Source and construction

- Narrative source: `context/histories/chapter-01-goblin-arrows/stage-01-la-emboscada-del-camino/04_step_4_refuerzos_cragmaw.md`. Existing reinforcements remain the veteran and bugbear; no new wave, cave entrance, wagon or story rule.
- The 15×15 container holds a lower arrival pocket, an S-bend around a blocking rock and a localized upper h1 pocket. The grass flank is short and reconnects; blocked h2 rock banks explain the turn without becoming a raised perimeter.
- Party starts below; the existing enemies use the upper pocket. The h0→h1 transition is connected, with real movement and melee attack to the deployed veteran covered by the focused check.
- Original chest remains at (5,6), range 2, with solid crate artwork and reachable interaction. Actor identities, order, kits and story effects remain unchanged.

## Assets

Reuse existing forest ground, grass banks, trees, rocks and crate frames through canonical AuthoredBoard helpers. No new art, M07 cave-pack override, actor scaling, camera/HUD or shared renderer/schema change.

## Proportionate proof

- The earlier worker was interrupted; no earlier RED/GREEN result is inferred.
- Parent ran `node node_modules/vitest/vitest.mjs run tests/storyMapReinforcements.test.ts` from the actual project: **5 passed**. This covers roster/chest, localized connected height, both approaches, real climb/attack and rejected interactions without state mutation.
- One desktop authoring visit captured the real battle and Map overview. Opened `/tmp/opencode/m03-preview.pYp6Gr/overview.png`; `battle.png` is retained beside it. Enemy bodies and the two connected pockets are readable in the overview.
- Full/related suites, builds, typechecks and the previously authored browser assertion scenario were deliberately not run, per the user's reduced-verification request. They are not reported as passing.
- The resumed worker's temporary runner was unavailable after restart; the installed project runner worked without installing or copying dependencies. No additional source correction was necessary.

Risk: none — local M03 terrain/deployment and guarded authoring selection, with existing public interfaces unchanged.
