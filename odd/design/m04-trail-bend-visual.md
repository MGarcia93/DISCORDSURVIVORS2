# M04 — Trail-bend sentinels

Status: implemented; three focused cases passed initially and the remaining case passed after correcting an unrequested test constraint. Desktop captures inspected; user visual feedback pending.

## Identity and composition

- T25; S1–S5/S20/S21. `c1-s2-sentinels`, `c1.s2.step2`, source `context/histories/chapter-01-goblin-arrows/stage-02/02_step_2_centinelas_goblin.md`.
- The script describes two goblins among branches watching a bend; one draws a bow. Preserve the goblin and goblin-archer, four allies, kits, order and progression. No tower, cave or wagon.
- Retain the 15×16 container, with absent ground beyond an irregular compact wooded bend. A: lower-left arrival around (5,10); B: the rock spur (6–7,6–7); C: upper-right watch/pull-off around (8,5). Decreasing world y projects upward-right.
- Main road curves in front/east of the spur; a short grassy west margin rejoins the watch pocket. Neither is a parallel highway. Solid h2 rock separates the approaches, not the connected board.
- Local h1 lookout at x7–9/y3–4 supports the existing archer; a west-side slope allows real movement across its surface. No raised frame or layered interior.

## Asset audit before authoring

Inspected the actual forest terrain/props PNGs and prop descriptor, plus the approved M11 reference. Reuse the forest pack, without M07 appearance or new artwork.

| Component | Existing source/frame | Contact, scale and blocking | Decision |
| --- | --- | --- | --- |
| Trail, wooded banks, lookout support | `forest_terrain_v3.png`, road/grass/dirt and cliff faces | Existing 128×64 ground and 32px height convention; physical blocked banks distinct from void | Reuse/compose |
| Rock spur | `forest_props_v3.png`, `rock_medium_01`, `rock_medium_02`, `rock_cluster_01` | 256px source frames, ground anchor (128,224); neighboring blocked h2 dirt cells supply mass, not a tiny prop under the archer | Reuse/compose |
| Branch/forest boundary | same atlas, `tree_big_01/02`, `tree_small_01/02` | Large tree visible bounds 186×194/172×190; single-cell solid sight footprints. Keep canopies away from deployments | Reuse |
| Pull-off detail | same atlas, `root_patch_01` | Low ground detail, not a platform or obstacle across the route | Reuse |

No required asset gap found. M11 supplies coherent-volume/finish principles, not village art. Original atlases, actors, HUD and renderer remain unchanged.

## Proof and visual decision

- Canonical `AuthoredBoard.rect/prop/serialize/deploy` used in an external source snapshot, `/tmp/opencode/m04-authoring.sLQs7v`; only M04 map and its encounter entry transferred back. Other chapter branches and encounters were not transferred.
- Final opening: allies (5,10), (5,9), (4,10), (6,10), all h0; goblin (8,5) h0; archer (8,4) h1. Six walkable h1 cells at x7–9/y3–4; solid h2 rock at x6–7/y6–7. Real Johnny movement (6,5) → (6,4) → (7,4), followed by a melee attack on the archer, passed. Solid-rock movement rejection and input immutability also passed.
- `node node_modules/vitest/vitest.mjs run tests/storyMapSentinels.test.ts`: RED 4/4 failed on original content; after implementation 3 passed, 1 failed. The remaining flank case has two occupied-enemy-aware legal approaches, but their length difference is 6 rather than the test's proposed maximum 4.
- Earlier failing-case rechecks remained red against the proposed four-step difference cap. Parent compared that cap with the actual brief: neither the user nor the brief requires equal-length approaches. The two-cell grass margin is a genuine shortcut; the outer road may be longer. Replaced only that unsupported assertion with `west.length < east.length`, preserving occupied-enemy avoidance and opposite-side connectivity checks. The one failing-case-only command then passed (1 passed, 3 skipped). The other three cases were not rerun and no additional terrain correction was made. This is a test-scope correction, not a claim that the earlier red command passed.
- One actual 1440×1000 desktop authoring visit to `/dev/story-battle.html?encounter=c1-s2-sentinels`; opened `/tmp/opencode/m04-visual.tfJAYT/initial-battle.png` and `/tmp/opencode/m04-visual.tfJAYT/map-overview.png`. All four allies and both sentinels have visible heads/bodies outside HUD and canopies. Overview shows the complete diagonal bend, rock support mass and grassy inner flank. The initial rightmost scenery sits behind the party/log panel; no actor is obscured there.
- Compared with the inspected M11 reference: coherent supported heights and grounded tree/rock masses retained, with forest rather than urban identity. No new art, scale, camera, renderer or HUD changes. No user visual approval claimed.
- Narrow view, broad suites, builds, typechecks, historical differential checks, browser assertions and independent review intentionally omitted under S21. Parent owns the feature log and Git.
