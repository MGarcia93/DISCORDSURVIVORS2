# M07 — Cragmaw approach visual worksheet

Status: T20/T21 art/layout visually approved and committed as `65fcba4`. Current focused/related checks, web types, generator, browser and independent compatibility proof pass. Parent closed isolated asset regeneration with the existing browser cache. Native assessment high (item 3); user chose "Omitir esta vez" and exact candidate-scoped decline was validated. No review record/approval; future reviews remain enabled. Older snapshots are historical.

## T21 — Approved deployment and longer opening

- Map is 14×17. Three opening rows move the four allies to (10,14), (10,13), (9,14), (11,14), keeping the same actors/kits. Archer is (3,5) h5, with a two-cell summit and a real side climb through (3,6) h4 / (3,7) h3 from the h2 left approach. Both lower approaches join that climb without passing through the occupied archer cell. Guard remains (7,6) h2 and goblin (9,7) h1.
- User approved the actual overview `/tmp/opencode/m07-high-archer-preview.dQ4irN/overview.png` as the standard for the other maps. The longer approach projects diagonally upward-right; the M07-specific old vertical-centroid expectation was updated accordingly.
- After approval: 8 focused tests pass; related suite had 29 passes and one obsolete-direction expectation, whose scoped correction passed. Web types and chapter generator check pass. One browser scenario passes after updating its old manual-start assumption from (7,7) h1 to actual (6,8) h0, with public-control joining/return paths, full high-climb grounding, real battle movement and save preservation. No gameplay behavior changed for that test.
- Browser proof `/tmp/opencode/m07-approved-recheck/`. No full app suite or root typecheck repeated; three known historical root-test typing errors remain outside scope. No claim that the old unchanged-40-cells/sight fingerprints still hold. Independent appearance isolation and commit/review remain pending.
- Independent verifier `ses_d894e9639ffeQWP1anH7oGHZkn`: 8 focused tests, generator check and production build pass. All 49 non-M07 public setups match baseline exactly, all 185 original non-Cragmaw assets are unchanged, M01 hash/chest/deployment is intact and only M07 deployment differs in encounter data. Its first art-regeneration command could not launch a browser because scratch HOME hid the installed cache; this was not a source defect. Parent supplied the existing cache through PLAYWRIGHT_BROWSERS_PATH in the same isolated copy, reran the exact importer once and observed all six generated PNG/JSON hashes identical. Parent spot-check of generator check passed. No installs or browser-suite repetition.

## T20 — Actual loose modular cave sheet

- Matching source: `/home/max/ds2_50_mapas_v3/Teselas isométricas de cueva pixel art.png`, 1448×1086, copied into `source/modular_cave_sheet/` with a locally authored crop/anchor manifest. Original is untouched.
- Terrain tops, stone wall faces, cave opening, bush and rocks use the same sheet. The importer bypasses prior stone recoloring. It removes saturated/white export-matte debris, reprojects cap tops onto solid 128×64 contact diamonds and normalizes wall faces to 32px rise. Remaining trees/props retain prior artwork.
- Corners and h3–h5 rear relief remain actual cell assemblies. No new stair prop or geometry is silently inserted, and no camera/actor/route/spawn change was made during this iteration.
- Initial capture showed black seams caused by baked cap sides/matte margins. Corrected with top-only reprojection and nearest interior texture at transparent edges. Final overview opened at `/tmp/opencode/m07-modular-sheet-preview.oFeDFR/overview-final.png`; actual battle capture beside it. Asset generation and visual authoring only; no tests/assertions/types/builds/verifier/native review/commit. User visual acceptance pending.

## T19 — Restore the height and replace the incorrect beige tint

- User rejected the height reduction and stone-color mismatch. Opened native cave artwork and previous overview before correction. Removing decorative depth did not authorize flattening its height.
- Retained the close footprint, restored h5 rear cells at depth <=8, h4 at depth9 and h3 nearer the entrance. Existing playable route symbols/elevations, actors and spawns are not edited. The removed distant mountain is not restored.
- The prior warm-only palette selection was incorrect: it discarded gray/violet stone colors and flattened contrast. Replaced it with 96 actual sampled colors from four exposed cave-block regions, excluding moss/soil. Cool terrain stone maps to those source colors rather than interpolating a beige tint. Cave image, props, actors and original atlases remain unchanged.
- Asset generation and actual scene capture only. Overview opened at `/tmp/opencode/m07-ridge-stone-preview.8YT9TA/overview.png`; battle capture retained beside it. No tests, assertions, types, builds, verifier, review or commit. Subjective color/shape acceptance remains with the user.

## T18 — Reference adaptation, compact silhouette and matching stone

- The user rejected literal use of V2 as the finish, excess non-playable background and the dark stone compared with the cave. This supersedes the previous direct-atlas preview, not the preservation of playable routes/actors.
- Removed distant mountain slabs instead of changing zoom. Kept a close h3 physical rim behind the entrance, with existing cave backing footprint and route supports. Playable row symbols/elevations, actors and spawn data are not edited. Removed decorative cells become blocked void; their rear sight walls are intentionally gone. Previous unchanged-sight test results are historical only.
- The importer samples non-moss stone colors from the cave entrance and adapts cool-gray terrain/cliff pixels locally toward that palette. Green moss, warm soil, the entrance, props and actor sheets are not globally filtered. Supplied originals remain intact. This is an adapted derivative, not unchanged V2 art.
- Asset generation only; actual battle and Map overview captures at `/tmp/opencode/m07-adapted-preview.nECbGP/`. Overview opened. No tests, assertions, build, types, independent verification, review or commit. Visual approval remains pending.

## T17 — Supplied cave_mountain_v2

- User authorized replacing the previous pack with V2 while preserving routes and characters, without tests. Source atlas/descriptor/README are copied into `web/assets/tilesets/cragmaw-rock/source/cave_mountain_v2/`; originals are untouched.
- V2 already supplies native 128×96 ground/wall frames with (64,32) anchors. The private importer reuses its four stone surfaces, grass/dirt surfaces, edge joins and natural rock/grass wall faces. Missing corner/material joins are composed from the same V2 ground pixels. No palette/contrast filter, camera change or actor scaling.
- Supplied cave opening is 320×208 at anchor (160,203), placed without resizing in the existing architecture slot. Trees, bushes and rocks replace existing aliases at their unchanged world positions, using V2 native size and anchors. Remaining prop aliases retain prior artwork. Sample-map stairs/overlays are not silently placed on campaign routes.
- The supplied 12×12 sample map is a reference, not the current campaign geometry. No campaign map JSON, spawns, routes, combat or character sheets were edited. The existing M07-only adapter remains the opt-in boundary.
- Ran only asset generation, then captured the actual battle and Map overview for visual authoring at `/tmp/opencode/m07-v2-preview.UeXMVr/{battle.png,overview.png}`. Opened overview. No test runner, assertions, types, build, verifier or native review. User visual approval is pending; preview remains uncommitted.

## T16 — Supplied cave_mountain_tiles visual preview

- User supplied the exact pack and requested immediate integration without tests/checking until visual OK. Original source is `/home/max/ds2_50_mapas_v3/cave_mountain_tiles`; required originals are copied under the M07 kit's `source/cave_mountain_tiles/` for a portable rebuild.
- The sheet/JSON explicitly describe estimated, non-grid-normalized anchors. `scripts/import-cave-mountain-tiles.mjs` adapts the supplied pixels to 128×64/32-rise terrain and preserves colors. Rock caps, cliff/wall textures, dirt/grass joins, the new cave opening and matching environmental props replace the previous generated substitutes. No palette/contrast filter or character scaling is applied.
- The 397×258 supplied cave opening is drawn without resizing in the existing 512px architecture channel using its (198,235) source anchor. Matching props are uniformly fitted to the old environment bounds. Tactical geometry, sight/spawn data, camera and character sheets are not edited in this preview.
- Opened the actual battle and Map overview with Playwright solely for visual authoring; no test runner, assertions, movement checks, typecheck, build, reviewer or native review was invoked. Screenshots: `/tmp/opencode/m07-supplied-preview.bHSK76/{battle.png,overview.png,dev.png}`; battle/overview opened. Art acceptance and all deferred functional checks remain pending.
- Baseline: `cef36e4`; preview changes intentionally remain uncommitted until visual feedback. The old private authoring command dispatches to the supplied-pack importer so it cannot silently regenerate the previous substitute art over this preview.

All T15/T14/T13 sections below are historical context for earlier versions.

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
- Independent verifier `ses_d8b0b4db9ffeFPN0F6fA1p1wSQ`: 8 focused tests passed; all 49 non-M07 public story setups matched baseline exactly without normalization; all 185 original assets/encounters and the M07 walkable/sight data were unchanged. One isolated generator run reproduced all five generated files byte-for-byte, and the chapter generator check passed. No candidate-caused blocker or artistic approval was reported. Its scratch is `/tmp/opencode/m07-verify.hdyWms`; source baseline `85a8f44`, candidate `cef36e4`.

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
