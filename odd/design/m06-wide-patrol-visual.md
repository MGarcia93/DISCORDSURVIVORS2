# M06 — Wide patrol road

Status: implemented; focused functional evidence observed; visual feedback pending.

## Identity and preserved behavior

- Encounter: `c1-s2-patrol`, story `c1.s2.step5`, bound by `src/story/storyIndex.ts` to `context/histories/chapter-01-goblin-arrows/stage-02/05_step_5_patrulla_cragmaw.md`.
- The script describes a widening road, a moving goblin patrol and its leader's belt horn, not a fort or cave. Attack/hide choices, story outcomes and the horn reward are unchanged.
- T27 covers S1–S5/S20/S21 locally. M01, completed M02–M05/M07, actors, roster/order/kits, searches, saves and engine policies remain outside this edit.
- M11 supplies construction/finish principles, not urban geometry. This scene keeps the existing forest palette and unchanged actor art.

## Composition and assets

- A: party at screen right. B: broad, mostly flat road through low patrol obstacles. C: leader and patrol at screen left, with the original archer on a short grassy shoulder. Both road ends remain visually open.
- The 17×16 container has clipped, oblique ground rather than a rectangular clearing or two parallel roads. A log and crate split local approaches; a six-cell h1 bank supports the shoulder. Separate woodland masses frame the road, not a continuous raised perimeter.
- The direct route crosses (8,6). The shoulder route crosses (8,9), continues through (8,10)/(7,10), and reaches (6,10) beside the leader. Route proofs explicitly exclude all occupied enemy cells. Every unoccupied walkable tile remains reachable.
- There is one surface per coordinate; no roof/interior overlap, height damage bonus, new enemy or mechanic.

| Required component | Inspected source | Decision and placement contract |
| --- | --- | --- |
| Wide road and grassy shoulder | `web/assets/tilesets/forest/forest_terrain_v3.png/json` | Reuse canonical road/grass surfaces and existing supported cliff faces. No new atlas/renderer work. |
| Woodland boundaries | `forest_props_v3.png/json`: `tree_big_01`, `tree_big_02`, `tree_small_01` | Reuse native anchors and solid footprints on separate blocked terrain masses, away from initial bodies. |
| Low control obstacles | Same atlas: `log_01`, `crate_01` | Reuse; log blocks (8,7)/(9,7), crate blocks (8,8); neither blocks sight. These are composed roadside objects, not a new barricade rule. |
| Shoulder support/details | Same atlas: `rock_medium_01`, `stump_01`, `grass_tuft_01` | Reuse canonical footprints/layers; rock and stump sit off the movement routes; grass is non-solid. |

Both atlas images and the approved M11 screenshot were opened before authoring. No missing required asset, new art, copied external reference or dependency remains. Optional fencing omitted: this is a passing patrol, not an invented fortified checkpoint.

## Geometry and real alarm opening

- Canonical `AuthoredBoard.rect/prop/connectScenery/serialize/deploy` generates only M06 and merges only its encounter entry. Final count: 44 walkable cells; six at h1, the rest at h0.
- Party cells are preserved: Papafrita (10,5), Negro (10,4), Papasito (9,5), Johnny (11,5); all now h0.
- Enemies: guard/leader (6,9) h0, goblin (6,8) h0, goblin (5,9) h0, archer (7,9) h1. The enemy anchor moves from (5,10) to (6,9), closer rather than extending the historically corrected opening.
- The existing deadline is **three completed individual turns**, not three rounds. The focused proof prepares the actual encounter, ends Johnny's opening turn, moves Negro through the public movement API and executes `bow-shot` on `enemy-1` while the clock is at one completed turn and unfired.
- A separate wait sequence in that same case observes no alarm after turns 1/2 and the `cragmaw-alarm` event deadline firing after turn 3. No timer, targeting, controller or approach policy is changed. This proves legal early engagement, not guaranteed damage, a guaranteed kill or a new horn-cancellation mechanic.
- A real Johnny turn climbs from (9,9) to (8,9), attacks the raised archer, descends and rejects entry into the crate without mutating the rejected input.

## Focused evidence and visual inspection

- `node node_modules/vitest/vitest.mjs run tests/storyMapWidePatrol.test.ts`: RED 2 failed/2 passed before implementation (missing obstacles and no shoulder attack). After implementation 3 passed/1 failed: the route test incorrectly required the BFS to select one particular crossing.
- Bounded test correction: require the upper gate at (8,6) explicitly; retain both shoulder cells (8,9)/(8,10). First failing-case recheck exposed an over-restrictive shoulder filter; second failing-case recheck passed: `node node_modules/vitest/vitest.mjs run tests/storyMapWidePatrol.test.ts -t 'M06 is a broad road'` (1 passed/3 skipped). All four cases have observed passing evidence, but no additional full-file rerun was performed after that correction, respecting S21.
- One desktop authoring visit at `http://127.0.0.1:5173/dev/story-battle.html?encounter=c1-s2-patrol`, 1440×1000. Initial battle and the same page's Map overview were captured and **opened**:
  - `/tmp/opencode/m06-wide-patrol-WBiwq8/initial-battle.png`
  - `/tmp/opencode/m06-wide-patrol-WBiwq8/map-overview.png`
- Observed: all eight bodies readable, horn leader exposed, road width/low obstacles/raised shoulder distinct, forest masses supported by terrain. HUD and canopies do not cover initial bodies. Existing renderer uses the unchanged `0.52 × camera` sheet scale; no actor/frame resizing or camera modification. No browser page errors observed.
- Relative to M11: coherent supporting volumes and actor-relative props retained; forest atlas finish remains visibly simpler than its urban modular construction. No user approval is claimed. The foreground canopy borders the shoulder; narrow viewport/panning behavior was not re-inspected in this bounded desktop visit.
- Related/full suites, builds, typechecks, browser assertions, differential sweeps and separate verification intentionally skipped. The generic height expectation changes only M06 to the brief's h1 shoulder; it was not separately executed.
- Parent owns the feature log, Git and final visual disposition. Scratch remains at `/tmp/opencode/m06-wide-patrol-WBiwq8` for parent cleanup.
