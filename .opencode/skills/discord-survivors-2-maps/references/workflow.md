# Build coherent locations, not decorated boards

## Reference hierarchy and scope

1. Respect explicit user corrections and the actual story script. Find the script through `binding.key` and `source` in `src/story/storyIndex.ts`; do not edit that generated index by hand.
2. Read the relevant M01–M50 entry in `odd/design/story-map-layouts.md` and current progress in `odd/tasks/story-map-redesign.md`. Treat proposed heights and dimensions as design targets, not measured facts.
3. Use `phandalin-approved.png` as an approved **construction and finish** reference. Its source is the existing `/dev/phandalin.html` canvas, backed by `web/dev/phandalin/map.json`, `tiles.json` and `tiles.png`. Do not use the screenshot as a gameplay background.
4. Keep the approved HUD and character art; the separate UI skill owns their presentation constraints. Use the narrative skill to check place/event continuity, not to rewrite dialogue for a map change.

This skill does not authorize repository changes by itself. A planning request stays read-only; an implementation request includes necessary in-scope tile creation only when authorized. Existing tool permissions and user-owned review consent remain unchanged.

## What M11 establishes

- Build a place with coherent full-size masses: facade, support wall, terrace, roof and stair should belong to one structure. A stair touching a random raised diamond is not equivalent.
- Use width and depth as well as height. A house occupies several cells; a wall follows a boundary; a terrace offers room to move. Do not scale a complete building down to the footprint of a chest.
- Compose major landmarks first, then routes and smaller details. Props reinforce the function of the location; they do not substitute for missing scene structure.
- Make height belong to the environment: foundations, service terraces, roofs, retaining walls, mine platforms, rock shelves and natural slopes. Do not raise the whole perimeter to satisfy an elevation count.
- Match materials, perspective, texture density and relative scale. A procedurally authored piece is not automatically compatible with the supplied painted atlas; disclose and compare its finish.
- Preserve geographic variety. A forest approach needs substantial connected rock/forest masses, a cave needs enclosing stone and a mine needs extraction/work structures. They do not need urban houses or equal prop density.

### Current chapter-one warning

The functional M02–M10 delivery in `1b645ad` is **not visually accepted**. The user explicitly said the other scenes should be like M11. Do not propagate the current floor-strip/stepped-bank pattern as a finished standard. The next authorized representative correction is M07, the Cragmaw cave approach; first establish its visual construction, then apply successful techniques to other locations.

Functional proof for movement, legacy compatibility and the corrected M06 alarm remains valid for the tested candidate. It is not permission to skip new checks after changing terrain, sight blockers, distances or scale.

## Ordered gates

### Gate 1 — Scene specification

Complete the worksheet before placing objects:

- Confirm MNN, encounter ID, story step and exterior/interior. Historical IDs can be misleading: M14/M15 are streets, M18 a room and M19 the Nothic cavern.
- Specify screen-space approach and actual A/B/C zones. Isometric x/y are not screen left/right; verify using the real projection.
- Draw the silhouette: path, L/T/S, chamber network, irregular clearing or justified rectangular room. Rectangular storage does not require rectangular visible or walkable ground.
- Anchor entrances in the correct enclosing volume and boundary. A cave mouth belongs to a mountain, not an isolated arch floating on a tiny platform. Not every building must touch a map edge.
- Distinguish visual height, walkable elevation, blocked volume and legal transitions. Make roofs/platforms useful multi-cell surfaces with real connected stairs where the brief requires them.
- Preserve scene constraints: no bypass of a guarded bridge, new escape route, inaccessible ranged enemy, implied swimming/jumping or automatic height bonus. Do not introduce simultaneous playable interior and roof at the same coordinate.

### Gate 2 — Asset coverage before art or map implementation

Read actual atlas descriptors and images; use the inventory as a locator, not a guarantee of fitness. Include relevant supplied packs without modifying their originals.

For each required component record: existing frame/path, material, orientation, proposed visual size, contact anchor, footprint, movement/sight intent, placement test and decision.

- **Reuse:** piece fits the scene and scale as-is.
- **Adapt/compose:** piece exists but needs neighboring modules, a different footprint, material-compatible variant, crop or runtime adapter. Verify the existing contract before declaring a new engine capability necessary.
- **Create:** absence is demonstrated and creation is authorized. Define the minimum piece and test it in its intended composition, not only on an empty atlas.
- **Request/block:** required art is absent and cannot be made with available permission or tools. Give one actionable request covering dependent pieces; do not silently replace a stone bridge with wood, a waterwheel with a winch or bunks with bedrolls.
- **Optional omission:** omit only a genuinely optional decorative detail, record it and preserve narrative identity. Do not omit a required cave entrance, house or industrial landmark to avoid asking for art.

Do not start dependent map authoring with unresolved required components. Independent specification work may continue. Never claim an asset request has been fulfilled until the file is received, inspected and usable.

### Gate 3 — Scale and integration proof

- Use unchanged approved actors at the **actual target renderer's scale**. Read its current code: the battle sheet ratio was `0.52 × camera`, while older Dev walkers used `0.72`; these are observations, not permanent constants to copy without checking.
- Compare visible feet-to-head/body and equipment separately from transparent frame bounds. An alpha scan includes equipment; it is not an anatomical height measurement.
- Place actor/door, actor/facade, actor/stair and actor/furniture references on the same ground plane. Also check the largest encounter sprite or its known footprint; mark missing enemy art honestly.
- Give houses, cave openings, towers, wheel assemblies and machinery enough world-space area. Adjust the piece, its modules and footprint together; do not hide a mismatch by shrinking actors or changing global zoom.
- Recheck anchors, shadow/contact, collision, sight blockers, occlusion and depth sorting after any resize. A larger PNG over a one-cell collision box is not a completed scale correction.
- Distinguish absent ground from visible blocked rock/walls. The current reserved `void` material is impassable and invisible, not a sight wall or an automatic underpass.
- New `footprint` or `walkSurface` metadata in an asset does not wire movement into a map. Author real terrain and blocker cells through supported content APIs.

### Gate 4 — Representative implementation and validation

Compose enclosing volumes, then walkable surfaces/accesses, then actors and small details. Preserve original supplied bytes; put new or adapted art in an isolated channel until its integration is verified. Do not replace character art to improve a screenshot.

Check all spawns, searches/cofres, connectivity, elevation transitions, sight and alarm opening viability. Compare existing consumer behavior if shared decoding/rendering changes; use deterministic tests first where applicable. Preserve M01 and unrelated scenes.

Use Playwright to open the actual scene, not just the atlas. Inspect initial deployment, the major landmark, a relevant ascent/descent and a narrower viewport. Open the captures; generating a file without looking at it is not visual inspection. Use the same scene/projection when diagnosing scale.

Compare side by side with the approved M11 reference:

| Check | Reject when |
| --- | --- |
| Identity | The scene could be any location after changing its title |
| Mass and enclosure | Mountains, walls and buildings are isolated toy props on a floor strip |
| Height | The only relief is a perimeter lip or arbitrary staircase pyramid |
| Connection | Stairs end in walls, facades do not support roofs, doors float or props cross walkable cells |
| Scale | Actors dwarf structures, doors do not fit bodies or furniture uses icon scale |
| Finish | Perspective/material/style clashes or exposed seams dominate the composition |
| Gameplay | Art hides units/targets or a new footprint breaks movement, searches or alarms |

Correct the representative scene before mass expansion. Report artistic status as pending, rejected or explicitly accepted; tests cannot grant that acceptance. User approval of one scene does not automatically approve all future maps.

## Tile request / creation specification

Give the exact MNN and role, material/style, world orientation(s), native canvas size, anchor/contact plane, visible dimensions relative to an actor, cell footprint, blocking/sight intent, adjacent joins and inspection route. Include the existing pieces tested and why they failed.

Create only the missing surface, corner, extension or major prop; do not rebuild an existing biome. If a request needs source-format, shared-renderer or movement changes, name that separate implementation scope and follow its verification rules.

## Delivery and recovery

Complete the worksheet and link evidence from the existing feature log. Keep design intent, implemented geometry, functional proof and user approval in separate fields. Record paths to art source/generated files and the exact commands/results. When temporary proof is lost, say so; do not invent retained files or repeat unrelated completed suites.

The next session must be able to identify which components are covered, which are blocked, which scene demonstrates the style and what authorized work remains without reconstructing chat history.
