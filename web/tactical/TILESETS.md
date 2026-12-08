# Use a tactical environment atlas

Run `npm run dev`, then open `/tactical-battle.html?scene=forest` for the forest acceptance board. The ordinary `/tactical-battle.html` remains the original procedural demo. Use `?environment=forest` to render that original board with the atlas, without changing its layout.

## Try the walkable building

Open `/dev/maps.html?world=dev.climbable-building&actor=papafrita&preview=0`.
Start at `(9,9)`, climb the east steps to `(9,4)`, then move left onto `(7,4)`.
Cross the wooden roof to `(4,5)` and take the west steps down to `(3,10)`, then
left to `(2,10)`. The status reports the current cell and height; feet follow
the actual surface rather than a fixed drawing offset.

Select **Play rooftop battle (4 vs 2)** to use the real tactical controls, or open
`/tactical-battle.html?scene=climbable-building`. Four existing heroes face two
goblins using their authored kits. Ordinary demo routes are unchanged.

This is a non-canonical, exterior-only terrain slice, not another campaign fight.
The roof is 16 walkable cells at height 6 with two step-by-step access routes;
walls are height differences, not a blocked building image. The fixture reuses
the supplied **building kit V4** through its private bitmap adapter. Cobbles,
flat roof tiles, northward plaza stairs, stone walls and the facade's door/window
come from the unchanged supplied PNG. Stair midpoints still coincide with the
actor's actual height. Terrain elevations, collision and both traversal routes
are unchanged; the source kit's `walkable` flags do not create board cells.
It does not change shared
atlas bytes, movement rules, saves, or add an interior below the roof.

The originals and provenance are in `web/assets/tilesets/building-kit-v4/`.
`web/tactical/buildingKitV4.ts` adapts the 256px source crops to our 128×64 board:
flat bitmap center `(128,144)`, wall-top `(128,112)`, and explicit tread/facade
anchors. The kit is not registered as a replacement for the six shared packs.
Sloped roofs, ridges, ramps and underpasses are not enabled by this fixture.

The previous generated `climbable-building` atlases and optional
`scripts/author-building-art.mjs` remain as the earlier prototype's source;
they are no longer imported by the active scene.

Run `npm test -- tests/climbableBuilding.test.ts` for route/compatibility checks,
and `npm run test:browser -- tests/browser/climbableBuilding.e2e.ts` for the Dev
walk, sprite grounding and linked 4v2 battle.
The browser check captures both stair runs, the rooftop, the real battle after
moving, and a narrower viewport. Inspect those captures: passing movement tests
alone does not establish that the environment reads correctly.
`npm test -- tests/buildingKitV4.test.ts tests/climbableBuildingVisuals.test.ts`
checks source checksums, piece mapping, image bounds, anchors and unchanged
height/collision layout.

## Try the forest

1. Select **Move** and climb from `(1,5)` through `(1,4)` to `(1,3)` (heights 0 → 1 → 2).
2. Restart and move through `(2,3)`, `(2,4)`, `(3,4)` to pass behind and in front of the central tree.
3. Use **Map** to hide the panels and fit the board on a narrow viewport. Drag the board to pan; **Center** resets panning.

## Available environments

| Environment | Open | Default ground |
| --- | --- | --- |
| Forest | `/tactical-battle.html?scene=forest` | grass |
| Cave | `/tactical-battle.html?scene=cave` | stone |
| Dungeon | `/tactical-battle.html?scene=dungeon` | flagstone |
| Mine | `/tactical-battle.html?scene=mine` | stone |
| Ruins | `/tactical-battle.html?scene=ruins` | grass |
| Village | `/tactical-battle.html?scene=village` | grass |

Every pack shares the supplied 128×64 top surface, 128×96 atlas cell and 32 px elevation step. `?environment=<id>` renders the existing demo board with a pack's atlas instead of its own scene. Unknown ids fall back to the procedural board rather than replacing it silently. Cave, dungeon and mine use the stone backdrop palette; forest, ruins and village keep the forest one.

The acceptance fixture reproduces the board layouts embedded in the supplied preview pages (`atlasBoards.ts`): heights, per-cell terrain frames and prop placements are the author's. A new tileset needs assets, a registry entry, and optionally its own preview layout.

## Add another environment

Define a `TilesetPack` in `environments.ts` with image imports, unchanged JSON atlas descriptors, source tile dimensions, elevation step, default material, and optional prop aliases. Pass it through `TacticalScreenOptions.appearance`. A fixture can override individual cells with `appearance.materials` and individual props with `sprite`, `layer`, or a relative visual `footprint`.

| Concern | Behavior |
| --- | --- |
| Coordinates | All graphics use the existing projection; the logical board stays unchanged. Source sprites are scaled to the 128×64 display grid. |
| Atlas frames | JSON rectangles, pivots and prop anchors define source crops and ground contact. PNG dimensions are checked after loading. Filtering is nearest-neighbor. |
| Terrain | Coordinate hashing chooses stable base variants. Supported neighbor edges/corners use descriptor metadata; unsupported combinations fall back to the base material. An explicit valid surface frame takes precedence. |
| Cliffs | Front faces outline with a thin dark contour. A positive height difference against a front neighbor stacks a material lip over rock. An open board edge is the island rim: the same lip plus one rock segment, so flat ground keeps a visible border instead of ending at the void. Road cliffs fall back to earth because no road cliff is supplied, and equal-height interior seams stay flat. |
| Depth | Terrain, props and animated units stay interleaved. Ground decoration and selection overlays precede upright objects at the same depth; foreground platforms can still occlude units. |
| Framing | Atlas art never renders below 1:1: downscaling loses the base detail that makes props read as resting on the floor. A board that does not fit is panned into place at 1:1 instead of shrunk; `Map` re-centres it and `Center` resets the pan. |
| Grounding | Props anchor at their descriptor anchor point, which is the centre of their cell. Low sprites (content height up to 96 px, such as rugs, rails, leaves and pebbles) draw as floor art; no fake shadow is added because at 1:1 the supplied art already carries its own contact shading. The atlas surface is drawn without an extra dark grid; the board keeps its island rim and front-face contours. |
| Gameplay | Atlas `walkable`, `blocksMovement`, cover, sight and footprints are not applied to combat. The domain board remains authoritative. Fixture obstacles are authored explicitly. |
| Missing artwork | Existing horse/wreck/arrows decorations retain their old rendering: the supplied pack has no equivalent. A failed configured atlas is reported explicitly, not replaced with generated terrain. |

The forest campaign development fixture (`app-tactical`) uses the same pack. Story campaign layouts, combat logic, sprites and animations are unchanged. The isolated forest scene reuses the existing demo combatants and provisional names; it is not a new canonical encounter.

## Shared architecture

All six environments support the optional `architecture` atlas channel, using the
unchanged supplied `ds2_architecture.png/json`. It contains castle, cave, village,
dungeon, ruins and mine structures. This is an additional prop image, not a seventh
ground-material pack. Ordinary props and existing acceptance boards are unchanged.

Story maps opt in automatically when an explicit prop uses `atlas: "architecture"`;
other callers can wrap their pack with `withArchitecture`. Original packs remain
unchanged, including their serialized shape. Use an exact architecture frame name.
The tactical screen and world sandbox resolve that channel explicitly; missing
architecture never falls back to an ordinary prop. The screen loads it only when
used, reports failure independently of terrain loading, and includes its authored
anchor and full frame in camera bounds. Both views depth-sort architecture with
actors. Optional visual footprint offsets must match the authored placement.

Architecture collision, line of sight and traversable ramps belong to the map,
not its image metadata. Preserve the source descriptors; do not convert their
approximate footprint hints into implicit combat obstacles.

## Verify

`npx vitest run tests/tileset.test.ts tests/forestDemo.test.ts` checks layout decisions and fixture/domain invariants. `npx playwright test tests/browser/tileset.e2e.ts --reporter=line` exercises loaded and failed textures, movement, elevations, prop ordering, and desktop/narrow screenshots. Screenshots are written to Playwright's external output directory, not into source assets.
