# M07 — Cragmaw approach visual worksheet

Status: T15 modular-rock kit integrated for visual feedback; focused checks pass and shared-composition compatibility verification is pending. The compact 40-cell layout and all starting positions are preserved. Root typecheck retains its previously reproduced baseline errors; user visual acceptance is not claimed.

## T15 — Modular natural rock, not another mountain backdrop

- Authority: S13 in the feature document; baseline `85a8f44`. Source audit and authoring preview preceded integration. Original forest/architecture atlases and approved actors remain unchanged.
- Created a separate `cragmaw-rock` terrain derivative: six left/right support faces (grass/dirt/deeper rock), six native rock-ground texture variants and twelve grass/rock edge/outside-corner/inside-corner joins. Native faces are 128×96 with a 32px rise and (64,32) contact anchor. Corners combine left/right faces; ascending access remains actual cells at h0/h1/h2, not a slope image that creates movement.
- The final top textures reuse the inspected native cave-stone grain, with three originals and three mirrored texture variants. The new side faces adapt a small native patch of the supplied forest cliff. Initial procedural fracture/large-facet attempts were rejected after opening the real scene: they produced fence-like repetition and geometric patchwork. The bounded correction replaced those synthetic patterns with the existing compatible fine stone texture. No new hand-painted master artwork is claimed.
- Removed the five large mountain/cliff props. The mountain is now blocked rock terrain at h3–h5 with an asymmetric rear ridge. Only `forest_cave_cave_mouth` remains a derived artwork piece, at its native 512×512 size and unchanged (256,464) anchor, with luminance-balanced palette/local contrast. It is still an adaptation of the supplied painted opening, not a newly drawn actor-style sprite.
- Filled exactly the five low blocked/non-sight-blocking notch cells `(7,5)`, `(8,5)`, `(8,4)`, `(9,4)`, `(9,5)` with physical rock. All 40 walkable cells/heights are byte-equivalent as a normalized coordinate/elevation list, every sight blocker is unchanged, and all encounter files/spawns remain byte-identical. Background blocked heights change only to construct the mountain. Current container remains 14×14: 65 absent cells, 91 blocked physical cells and 40 walkable cells.
- `withCragmawRock(mapId, pack)` is a paint-only opt-in in both real story composition and Dev. Other IDs receive the exact original pack object. Shared renderer, schemas, movement, actor scale, global camera and the six default packs remain untouched. The pre-existing numbered Dev selector must remain outside this work unit even though its file also receives the art opt-in.
- RED: the new art integration test expected `cragmaw_terrain.png` and observed the original forest atlas. GREEN: 20 focused tests across `cragmawArt`, `cragmawApproach` and `storyMapRedesign`; web typecheck, nine-map generator check and diff check passed. The final texture-only recheck ran the three art tests, all passed. No full application suite or root typecheck was repeated.
- Browser proof: M07 actual battle movement, complete outer/cave-side round trip, feet projection, blocked-step rejection and save preservation passed. Opened actual battle/Dev/narrow captures. Final texture-only visual recheck is retained at `/tmp/opencode/m07-rock-kit.xvaGmV/{final-battle.png,final-overview.png,final-narrow.png}`; initial/rejected captures are not approval evidence. The black notch is covered by rock rather than decoration.
- Material repetition and finish are judged visually, not by the passing tests. The supplied cave-opening silhouette remains a different source from the actors; user feedback on that remaining artistic match is pending. Stream artwork remains outside this kit and is not claimed complete.

The T14/T13 sections below are historical evidence and do not describe the current background artwork.

## Current revision — A short clearing, not a stair corridor

- User authorized a shorter, wider, asymmetric M07 after seeing that real zoom did not fix the previous linear silhouette. Revision baseline: `05afdb0`. Global camera/zoom, actor scale, shared painter and authoring API remain unchanged.
- Asset gate: reuse the same painted cave/mountain/cliffs, grass/dirt, trees and two existing one-cell rocks. No new tiles or character art are needed to rearrange the space. Stream and natural support-face polish remain separate unresolved T13 art gaps.
- Container reduced from 17×17 to 14×14. Current terrain: 70 absent cells, 86 blocked physical-ground cells, 40 connected walkable cells (h0=24, h1=6, h2=10). The main clearing stays low and broad; only the cave threshold and left shelf rise to h2. Repeated full-width h0–h4 bands are removed.
- The unchanged four allies now start at `(10,10)`, `(10,9)`, `(9,10)`, `(11,10)` at h0. The existing guard is `(7,6)` h2, goblin `(9,7)` h1 and archer `(5,8)` h2. All non-position roster fields, kits, alarm/story branches and other encounters are preserved.
- The central rocks occupy `(7,8)` and `(7,9)`. The southern approach goes around their left through `(6,10)` → `(5,10)` h1 → `(5,9)` h2. The northern connection uses `(7,7)` h1 → `(6,7)` h2 → `(5,7)` h2. Both reach attack cells on opposite sides of the same archer. The right side of the lower clearing provides a wider approach to the threshold rather than another narrow central stair.
- RED: the new compact-engagement assertion failed on the previous 17-wide container. Final focused check: `node node_modules/vitest/vitest.mjs run tests/cragmawApproach.test.ts tests/storyMapRedesign.test.ts` — 17 passed. Existing real-kit attacks from both entrances, blocked-shot/movement immutability, all-open-cell connectivity, first-map protection and neighboring chapter layouts pass. No duplicate independent tests were added.
- One browser pass: `node node_modules/@playwright/test/cli.js test tests/browser/cragmawApproach.e2e.ts --reporter=line --output=/tmp/opencode/m07-clearing.ZIHVqD/browser` — 1 passed. It checked all four actual battle feet inside the initial board viewport, actual battle movement, a complete manual round trip through both approaches, projected feet at every step, a rejected rock step and unchanged local storage. Desktop battle, Dev deployment and narrow captures were opened and inspected.
- Current captures: `/tmp/opencode/m07-clearing.ZIHVqD/browser/cragmawApproach.e2e.ts-Cra-7ffc6-nt-connect-to-the-forecourt/{battle.png,deployment.png,narrow.png}`. Camera scale was not changed; the complete party is visible in the initial real battle capture. Background mountain cropping is allowed as enclosing scenery, not proof of playable summit cells.
- `node scripts/author-story-maps.mjs c1 --check` and diff check pass. Regeneration ran in the external copy and proved all eight non-M07 map outputs and every other encounter unchanged before copying only the two M07 data files back. Staged skill patch is unchanged. No full unit/browser suite, root typecheck, build or independent verifier was repeated: this revision changes only M07-local recipes/data and their focused checks.

The following T14/T13 sections are historical evidence for the previous, longer layout, not current geometry or coordinates.

## T14 — Tactical routes rather than a single stair

- Authority: S12 in `odd/tasks/story-map-redesign.md`. Only M07 changes; no new enemies, abilities, height bonuses or playable mountain summit.
- Asset gate: reuse the audited painted mountain/entrance/cliffs and forest ground. `rock_medium_01` and `rock_cluster_01` are existing forest frames with one-cell movement/sight-blocking footprints; no new artwork or renderer adapter is required for these route dividers. Remove the tree that occupied the new ledge rather than hiding a traversable route behind its canopy. The missing stream and natural support-face art remain T13 gaps, not fulfilled requests.
- The direct approach still reaches the h3 cave forecourt. An exterior ascent follows `(10,12)` → `(9,12)` → `(8,12)` → `(7,12)` → `(6,12)` → `(5,12)` → `(5,11)`, rising from h0 to h4 one legal step at a time. A second connection joins the same ledge through `(7,9)` → `(6,9)`. These are actual terrain cells, not walk-surface metadata on a cliff image.
- The existing archer moves to `(5,10)` at h4. Melee attackers can reach its south side at `(5,11)` from the exterior ascent, or its north side at `(5,9)` from the cave-side connection. The guard remains at `(7,7)` h3 and the other goblin shifts to `(9,7)` h3. The original four allies, IDs, actor kits, story branches and alarm state are unchanged.
- Rock at `(8,10)` and `(8,11)` divides the approaches and blocks sight. Height does not let a shot pass through these sight blockers; no extra damage, accuracy, cover percentage or flanking bonus is introduced. Choosing a route changes access and line of sight, not the combat rules.
- Current 17×17 container: 116 absent cells, 103 blocked physical-ground cells and 70 connected walkable cells: h0=21, h1=6, h2=8, h3=26, h4=9. The main mountain remains blocked scenery.
- RED: three new deterministic tests failed on the prior M07 (archer still at `(6,7)`, no usable exterior ascent, dividing rock not blocking). GREEN: all four M07 unit tests pass, including public `moveTacticalUnit` and `confirmTacticalAbility` attacks from both ledge entrances, plus unchanged state after rejected movement/shot. Attack probes reposition only the test ally near each final ascent; separate route tests prove both full approaches from the unchanged actual deployment. They do not simulate an entire enemy-AI battle.
- Browser proof now traverses a complete main descent → outer ascent → ledge → cave-side return, checks actual sprite-foot projection at every step, rejects a rock step and returns to the original feet coordinates. The old failing initial-status assumption was removed: the initial text is an instruction, not a live coordinate readout. Initial tactical browser run passed, including an actual battle move and save sentinel.
- Initial captures opened under `/tmp/opencode/m07-tactics.Y3834R/browser-initial/`: `deployment.png`, `outer-ledge.png`, `battle-overview.png`. The archer and reachable ledge are visible, unlike the decorative mountain summit. Material finish remains blocky; this is tactical improvement, not approval of the unresolved M11-level finish. Final narrow capture and final checks follow below.
- Root typecheck was reproduced on the prior-code scratch snapshot and current code. Both fail only at `tests/storyPatrolApproach.test.ts:16,19,26` with the same three diagnostics. New M07 test typing errors observed during implementation were fixed; none remain. Do not report root typecheck as passing.
- Generator differential: prior/current `c1 --check` and `--help` have identical stdout/stderr and exit 0; invalid `c99 --check` has identical stdout/stderr and exit 1. Eight sibling map outputs, unrelated stage2 entries, all ally placements and every non-position roster field remain unchanged.
- Final own checks: focused 23 tests, full 986 tests across 132 files, 18 browser tests, web typecheck, web build, nine-map generator check and diff check passed. Root typecheck remains failed only at the three reproduced baseline diagnostics above.
- Independent verifier `ses_d981b12ecffeVQvJiNY4kSPTO0` reported no T14/S12 blockers. It executed both complete routes from the unchanged actual deployment and attacked the archer with `johnny-fists`, without relocating combatants; other actors passed their turns, so this is not enemy-AI simulation. Rejected occupied, outside-board and blocked destinations left session hashes unchanged. Its focused tests, M07 browser check, web typecheck/build and generation differential passed. All eight sibling maps and 185 original web asset files matched baseline; no additional tests are needed to establish this result.
- Evidence retention note after the server restart: parent proof `/tmp/opencode/m07-tactics.Y3834R/` and verifier scratch `/tmp/opencode/m07-independent.MihvKR` are no longer present. Commands/results and opened-capture observations above are retained in the conversation, but those temporary screenshots/probes are not available as files. Do not rerun suites solely to recreate temporary proof. The committed regression tests remain in the repository; no duplicate independent test file was added.

The sections below retain historical T13 measurements, failures and visual assessment; they are not the current T14 result.

## Identity and authority

- T13, S1–S5/S8/S11; encounter `c1-s2-guards`, step `c1.s2.step6`.
- Source: `context/histories/chapter-01-goblin-arrows/stage-02/06_step_6_guardias_cueva.md`: forest opens against rock, shrubs conceal the entrance, stream emerges from inside. Preserve all narrative branches and combatants.
- Reference opened: `.opencode/skills/discord-survivors-2-maps/references/phandalin-approved.png`. Use its joined volumes, supports and finish, not its urban buildings.
- Preserve M01, M11, all other maps, M06 alarm/opening, actors, shared rendering and external artwork.

## Composition before implementation

- Screen bottom → top, with A near world (12,12), B near (8,8), C near (6,6). These are proposals, not measured deployment.
- Irregular widening forecourt joins a lower wooded approach; the rectangular container remains 17×17. No isolated islands.
- A broad continuous upper rock mass reaches the rear boundary. Painted cave mouth overlaps its flanking cliff modules, rather than standing apart from a distant mountain prop.
- Forecourt at h3, lower approach at h0; broad natural steps, each cardinal transition at most one level. No roof/interior overlap or playable mountain summit.
- Stream follows one outer flank, not a compulsory water crossing. Guard positions remain in front of the opening with exposed feet.

## Asset coverage audited before map authoring

All architecture frames below are 512×512 with contact anchor (256,464). Footprints are suggested offsets, not collision generated from alpha; `AuthoredBoard.architecture` aligns their rearward footprints. Inspect both art and map collision after composition.

| Component | Inspected actual source/frame | Orientation / visible size / footprint | Decision |
| --- | --- | --- | --- |
| Entrance | `architecture/ds2_architecture.png/json`, `forest_cave_cave_mouth` | Front-facing natural opening; visible bounds 480×322; suggested 4×3 | Adapt through joined composition; no replacement art |
| Upper rock | Same, `forest_cave_mountain_mass` | Irregular rock/moss silhouette; 474×320; 4×3 | Reuse in connected rear mass |
| Flank rising screen-right | Same, `forest_cave_cliff_x` | Rock/moss stepped faces; 414×338; 3×2 | Reuse adjoining entrance |
| Opposite flank | Same, `forest_cave_cliff_y` | Opposite face; 388×348; 2×3 | Reuse adjoining entrance |
| Low support | Same, `forest_cave_cliff_mass` | Broad moss-covered rock; 410×300; 3×2 | Available, use only if a join needs it |
| Ground and support faces | `forest/forest_terrain_v3.png/json` | 128×64 ground, 32px rock courses; grass/road/dirt/rock faces | Reuse; no masonry substitution |
| Forest edge and shrubs | `forest/forest_props_v3.png/json` | Native trees, bushes, boulders; foot-contact anchors | Reuse on attached blocked ground only |
| Stream | `forest_terrain_v3.json` ground/transition entries inspected | Only grass/dirt/road; no water frame in this pack | Deferred, not depicted as dirt |
| Built access alternatives | `building-kit-v4/building_tiles_v4.png` | Four-direction stairs, landings, walls, roofs, foundations | Inspected; not natural mountain faces; omit urban kit |
| V8 alternatives | External `ds2_v8_urban` descriptors searched for rock/cliff/cave/mountain/natural | No named matches | Not evidence of a missing natural kit elsewhere |

Required landmark/access artwork resolved by reuse and composition; no new painted asset established. Forest has no water frames. A visible stream is deliberately deferred rather than mislabeling dirt as water or borrowing a new terrain channel without proof. This leaves the stream detail of the narrative incomplete; the bounded correction addresses the required mountain/entrance/access, not new water mechanics. First attempt composes existing painted rock pieces rather than generating a geometric imitation.

## Scale and proof plan

- Existing battle uses 128×64 projection, 32px rise and unchanged actor scale. Dev's 0.72 sheet scale differs from battle's 0.52×camera; transparent frame height is not body height.
- Visible actor/entrance comparison, grounding and joins are pending actual browser inspection; no numerical scale claim is made from atlas bounds.
- Public movement must connect A–B–C, reject blocked rock, and retain every free spawn. Inspect Dev preview, manual ascent/descent, real battle and narrow viewport.
- Routes: `/dev/maps.html?world=c1.cave-mouth&encounter=c1-s2-guards&preview=1`; `/dev/story-battle.html?encounter=c1-s2-guards`.
- Parent owns feature-log updates, review, independent verification and git actions.

## Implemented evidence and stopping point

- Source baseline: `adbb87c`. Only the M07 dispatch/recipe, generated map and guard positions changed. No atlas or shared composition branch was introduced.
- The 17×17 container contains 122 absent cells, 107 blocked physical-ground cells and 60 walkable cells. Open heights: h0=19, h1=5, h2=9, h3=27. All 60 open cells connect through public step-1 traversal in the unit test. Four allies and three goblins have free unique spawns.
- Existing full-size natural modules produce one visibly joined mountain/entrance. No art was created; original source images remain untouched. Contact anchors retain the inspected (256,464) convention. Cave clearance appears comfortably larger than the visible goblin bodies; no anatomical pixel measurement was completed, so no measured ratio is claimed.
- First self-inspection rejected the repeated full-width dirt tiers. One bounded visual correction narrowed the middle bank and increased attached grass coverage. The final captures still expose repetitive sawtooth terrace edges and masonry-like support textures. This is **not** visually equivalent to the approved M11 finish. The fixed battle camera also crops the top/bottom of this larger landmark/party; public camera pan works, but no shared-camera change is authorized here.
- RED: new rear-mountain/forecourt test failed on the missing boundary-connected elevated mass; 19 legacy focused tests passed. GREEN: all 20 focused tests passed after implementation and again after the correction. Pure art has no meaningful deterministic RED.
- Final focused command: `node node_modules/vitest/vitest.mjs run tests/cragmawApproach.test.ts tests/storyMapRedesign.test.ts tests/voidTerrain.test.ts tests/storyBattleLoot.test.ts tests/storyPatrolApproach.test.ts` — 5 files / 20 tests passed.
- `npm run typecheck` — fails at untouched `tests/storyPatrolApproach.test.ts` lines 16, 19 and 26 (possibly undefined tile/movement/blockers). That file is byte-identical to `adbb87c`; no out-of-scope repair attempted.
- `npm run typecheck:web` and `npm run build:web` — passed after latest code/test edits.
- Final browser command: `node node_modules/@playwright/test/cli.js test tests/browser/cragmawApproach.e2e.ts tests/browser/storyMaps.e2e.ts tests/browser/manualWorldMovement.e2e.ts tests/browser/devEncounterPreview.e2e.ts --reporter=line --output=/tmp/opencode/m07-visual.htGCf6/verified-browser` — 16 passed / 1 failed. Existing preview/manual/legacy landscape checks pass. New M07 test reached and passed actual battle movement after using public camera pan, then failed its initial manual status assertion: expected `(8, 8), height 3`, received `Move with WASD or the arrow keys.` The initial status is only updated on movement; this is a harness assumption, not observed traversal failure. Stopped after the bounded correction attempts rather than iterating further. Manual ascent/descent and quantitative moving-feet proof remain **unverified**.
- Earlier browser attempts: first clicked a target under the fixed HUD; second tried Move while Map overview hid the controls. Final attempt fixes those interactions but exposes the initial-status assertion above. These failed observations are not GREEN evidence.
- `node scripts/author-story-maps.mjs c1 --check` — all 9 encounters checked. Generation ran only in the external snapshot; copied back only M07 map and stage2 JSON after checking all other generated outputs. Every unrelated stage2 entry and all non-position guard fields remain unchanged.
- Parent's 35-entry protected manifest differs only for the two authorized generated files. All 90 tracked sprite files match baseline Git blob hashes. Staged skill/AGENTS patch equals the parent's saved patch exactly. `git diff --check` passes; no worktree cache/scratch appeared.

## Captures opened and next work

Proof root: `/tmp/opencode/m07-visual.htGCf6/` (parent cleanup after evidence use).

- `pre-correction/deployment.png`, `pre-correction/battle.png`: first implementation, not original-baseline captures.
- `verified-browser/cragmawApproach.e2e.ts-Cra-9b53f-orecourt-ascent-and-descent/deployment.png`: final Dev deployment, opened.
- Same directory, `battle-overview.png`: actual final battle, opened; `battle.png` also retained.
- Same directory, `test-failed-1.png`: actual manual forecourt with Papafrita, opened; not proof of ascent/descent.
- `verified-browser/storyMaps.e2e.ts-c1-s2-gua-722c4-t-on-the-authored-landscape/c1.cave-mouth-narrow.png`: 1000px viewport, opened.

M11 comparison: mountain identity, joined mass and entrance scale improve materially; useful h3 forecourt exists. Lower support finish, contour rhythm, stream detail and complete movement/grounding evidence remain insufficient. No original-baseline screenshot was newly captured; do not label pre-correction images as baseline.

Concrete next art experiment, not an assertion that all natural rock is missing: adapt two 128×64/32-rise left/right exposed support strips from the existing painted cliff texture, plus grass/rock seam treatment at their upper edge. Anchor them to the same ground diamonds and keep collision unchanged. This needs an M07-local terrain adapter if pursued; do not replace the six default packs. A stream would additionally need a local water-ground frame/channel composition. Parent must decide subsequent work; do not expand to other maps from this partial candidate.
