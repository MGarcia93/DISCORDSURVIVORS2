# M02 — Patrol road

Status: implemented and functionally verified. Actual captures inspected; user visual acceptance pending.

## Identity and composition

- T23; S1–S5/S20. Encounter `c1-s1-patrol`, story `c1.s1.step3`, source `context/histories/chapter-01-goblin-arrows/stage-01-la-emboscada-del-camino/03_step_3_patrulla_goblin.md`.
- Another patrol appears farther along the forest road with an archer. Dead horses remain behind; no second wagon, cave, secret path or new combatant.
- Preserve M01, all four heroes, two original enemies and their order/kits, saves, story, chest/search `(4,5)`, and every sibling map.
- Container 15×14. Curved road runs screen-left to screen-right: party before the curve near `(3,9)`, rock bend `(7,6)`, patrol beyond near `(9,4)`. Ground ends at physical grass banks, then void, not a raised rectangular frame.
- Main road approximately three cells wide with a bend widening. Short grass pull-off `(4,6)` reaches the solid crate at `(4,5)`; the small grass flank `(6,5)` rejoins immediately past the rock, not a parallel road.
- Local h1 shelf `(8..10,3)` and `(8,4)` connects to h0 at `(8,5)`; no layered surface. The normal canonical deployment places the first enemy at `(9,4)` h0 and archer at `(9,3)` h1. The supported rear bank is h1, not a playable summit.

## Asset audit before generation

Inspected `web/assets/tilesets/forest/forest_terrain_v3.png`, `forest_props_v3.png` and relevant descriptor entries. M11's approved capture supplies construction/finish principles, not urban or cave artwork.

| Role | Existing frame and evidence | Decision |
| --- | --- | --- |
| Road and bank | Forest road/grass tops and cliff joins, 128×64 ground | Reuse; compose one localized h1 margin |
| Forest masses | `tree_big_01/02`: 186×194 / 172×190 visible pixels; small trees 111×130 / 130×170; anchor `(128,224)`, one solid sight-blocking cell | Reuse unchanged, outside core movement |
| Real dividing rock | `rock_medium_01`, 108×75 visible, anchor `(128,224)`, one blocked/sight-blocking cell | Reuse at `(7,6)` |
| Shelf bank stone | `rock_medium_02`, 112×77, same anchor and one-cell blocker | Reuse on rear bank |
| Fallen log | `log_01`, 70×47, two-cell X footprint, blocks movement but not sight | Reuse at `(2,11)` and `(3,11)`, outside road |
| Existing search | `crate_stack_01`, canonical authoring and story-loot helpers | Reuse solid at `(4,5)`; do not add loot |

No required missing artwork identified. No new atlas, art wrapper, renderer or schema. Approved actors, HUD, scale and zoom stay unchanged. Exact occlusion, slope joins and relative scale require actual browser inspection, not descriptor inference.

## Verification and visual decision

- RED observed before implementation: five focused tests failed; height/archer, rock and real movement/attack failures demonstrate missing requested behavior. One preservation assertion initially misstated the existing search range as 1; corrected to its actual unchanged value 2.
- GREEN: `node node_modules/vitest/vitest.mjs run tests/storyMapPatrol.test.ts` — 5/5 passed, including after the visibility correction. Occupied-enemy-aware routes cross `(7,5)` or `(7,7)` around the blocked rock; real `moveTacticalUnit` and `confirmTacticalAbility` climb to `(8,3)` and execute Johnny's melee attack on the archer from both approaches. Rejected movement leaves the session unchanged. Original IDs/order, chest range 2 and reachable adjacent `(4,6)` preserved.
- Related: `node node_modules/vitest/vitest.mjs run tests/storyMapRedesign.test.ts tests/storyBattleMaps.test.ts tests/storyBattleLoot.test.ts tests/cragmawArt.test.ts tests/cragmawApproach.test.ts` — 26/26 passed, including M01 hash and M07 direction/proof.
- `npm run typecheck:web` — passed after restoring the existing Tomi JSON/PNG to the external snapshot; initial snapshot-only missing import failed. No source fix needed.
- `node scripts/author-story-maps.mjs c1` — succeeded only in external current/base snapshots, stdout `c1: 9 encounters authored`, empty stderr, exit 0. Differential confirms all sibling maps/encounters identical; only M02 map and combatant cells/elevation differ. Only the generated M02 map and patrol deployment were transferred to the workspace.
- `node node_modules/@playwright/test/cli.js test tests/browser/storyMapPatrol.e2e.ts --reporter=line --output=/tmp/opencode/m02-patrol.E574lVhH/browser` — 1/1 passed. Actual initial six-unit battle, h1 archer, Johnny move `(4,9)` → `(4,8)`, unchanged complete localStorage and no page errors. First launch failed because scratch lacked existing `pwa.config.ts`; copying it resolved startup. Vite also logged a missing unrelated party-screen portrait in the incomplete snapshot, without failing this scenario.
- Final corrected map: 38 walkable cells, 4 playable h1 cells, 135 void cells, 13 original-forest prop placements. Ordinary `AuthoredBoard` serialization/deployment and story chest helpers reused; no special deploy helper or shared API change.
- Preview: `/dev/maps.html?world=c1.goblin-patrol&encounter=c1-s1-patrol&preview=1`.
- Battle: `/dev/story-battle.html?encounter=c1-s1-patrol`.
- Opened all five actual PNGs under `/tmp/opencode/m02-patrol.E574lVhH/browser/storyMapPatrol.e2e.ts-M02--1c570-without-changing-saved-data/`: `deployment.png`, `battle.png`, `overview.png`, `moved.png`, `narrow-overview.png`.
- Compared with M11 construction principles: forest identity, full-size trees with grounded trunks, physical forest margins, localized supported shelf and readable rock bend; no urban/cave copy. Unchanged actors are visible on the desktop overview and not hidden by tree canopies; slope faces meet the shelf. Natural banks retain the existing forest atlas's exposed stone faces, not newly painted earth art.
- Bounded correction: shifted only the M02 patrol anchor and localized shelf one world-X cell inward. Both enemies are now clearly visible in the default 1440×1000 battle, without camera input or canopy overlap. No road opening, chest, rock flank, props, actor scale, HUD, renderer or camera changes.
- Visibility RED: the added browser assertion failed before placement changes, reporting six archer body/head samples inside the painted PARTY/LOG rectangle. Initial hit-test-only draft falsely passed because the panel is pointer-transparent; the meaningful check combines `elementFromPoint` with panel rectangle exclusion. The existing projector already returns CSS offsets; sprite sample offsets use camera scale and CSS/backing-canvas ratios.
- Visibility GREEN: `node node_modules/@playwright/test/cli.js test tests/browser/storyMapPatrol.e2e.ts --reporter=line --output=/tmp/opencode/m02-patrol.E574lVhH/browser-correction` — 1/1 passed on the first post-placement recheck, including both enemies' head/body samples, real move and unchanged storage. The same unrelated scratch portrait import warning remains. No broad suite/type/build rerun for this coordinate-only correction.
- Opened corrected `battle.png`, `overview.png` and `narrow-overview.png` under `/tmp/opencode/m02-patrol.E574lVhH/browser-correction/storyMapPatrol.e2e.ts-M02--1c570-without-changing-saved-data/`. Archer body/head and melee goblin are clear of the HUD and tree canopies; the h1 shelf remains legible. The prior captures remain historical evidence of the reported blocker.
- Remaining advisory: the 900×800 camera still crops road ends. No global fit changes attempted. This is not a claim of complete narrow-screen visibility or user acceptance.
- User visual acceptance is separate and remains pending. Parent owns feature log, review and Git. Scratch `/tmp/opencode/m02-patrol.E574lVhH` retained for parent cleanup.
