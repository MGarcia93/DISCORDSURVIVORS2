# M07 natural-rock construction kit

## Active preview: new modular cave sheet

Source: the supplied `Teselas isométricas de cueva pixel art.png`, copied to
`source/modular_cave_sheet/tiles.png`. Its local `tiles.json` records crop regions
and estimated anchors. Existing `node scripts/import-cave-mountain-v2.mjs`
prefers this sheet when present; the older authoring entry points reach the
same importer.

Caps, wall faces, cave, bush and rocks use the sheet's material colors directly,
without the previous palette tint. Export-matte saturated/white debris is
removed from the derivative only. Cap tops are reprojected to solid 128×64
diamonds; baked side thickness is not imported as another terrain face. Wall
faces fit the existing 32px rise. Corners/heights assemble from real cells.
Trees and unmatched aliases retain prior artwork. Stairs are not automatically
placed on tactical routes.

The compact h3–h5 ridge is retained. The accepted deployment adds a connected
high archer and three opening rows without changing actor sheets or kits.
The user approved the final T20/T21 scene. Focused movement/art checks, related
compatibility checks, web types, production build and one browser scenario pass.
Independent inspection found all 49 other public setups unchanged; an isolated
rebuild reproduced all six generated PNG/JSON files. The task/worksheet record
the exact checks and limitations. All sections below describe prior previews.

## Active preview: adapted cave_mountain_v2 reference

The current M07 appearance adapts the supplied V2 atlas copied into
`source/cave_mountain_v2/`. Rebuild with
`node scripts/import-cave-mountain-v2.mjs`; older authoring entry points prefer
this importer when the V2 source exists.

Ground/wall frames use native 128×96 pixels, (64,32) anchors and 32px rise.
Supplied grass/dirt edges are reused; missing material/corner joins are composed
from V2 surfaces. Cool stone in ground/wall frames maps to 96 actual colors sampled
from exposed cave blocks, including gray/violet shadows and highlights; the
rejected beige interpolation is no longer used. Moss and soil retain their colors. Cave
and environmental props use native supplied dimensions without color filters.
Other prop frames retain their existing art.

The supplied 12×12 sample map is not imported. Campaign M07's surplus decorative
rear mountain is reduced in footprint, retaining an h3–h5 ridge; playable routes/elevations, spawns
and characters are not edited. Removed background sight walls are no longer
present; previous sight-preservation results do not apply. Sample stairs and rock overlays
are not automatically added to gameplay cells. `authoring-preview.png` below
is historical; current scene captures are recorded in the M07 worksheet.

This is an uncommitted visual preview, not verified delivery. No tests, builds,
typechecks or review until the user approves the visual appearance.

The following sections describe earlier versions.

## Current visual preview: supplied cave_mountain_tiles

The active artwork now comes from the user's supplied `cave_mountain_tiles`
package, copied into `source/cave_mountain_tiles/` without modifying its originals.
This is a **visual preview awaiting user OK**. No tests, builds or review have
been run for this iteration; earlier verification does not cover these new bytes.

Run `node scripts/import-cave-mountain-tiles.mjs` to rebuild the preview.
The existing `author-cragmaw-rock.mjs` command also dispatches to this importer
when the supplied source folder is present.

The importer normalizes estimated native anchors to the existing 128×64 grid
and 32px rise, retains supplied colors, and uses the supplied cave opening,
rock caps, cliff faces and matching tree/bush/rock props. Props are uniformly
fitted to their previous environmental footprints; actor sheets and scale are
unchanged. The 397×258 cave image is placed without resizing in the existing
architecture channel. No tactical map cells, spawns or other maps are edited.

The historical generated kit description below records the previous version,
not a claim about validation or authorship of the supplied preview.

M07-only derivatives of the supplied forest/architecture artwork. Original
atlases and approved actor sheets are not modified.

## Pieces and assemblies

- Six 128×96 left/right support faces: grass, dirt and deeper rock, with a 32px
  rise and the existing (64,32) contact anchor. Natural texture comes from a
  native-size patch of the supplied forest cliff, replacing masonry courses.
- Six 128×64 rock-ground surfaces and twelve grass/rock joins: four edges,
  four outside corners and four inside corners.
  Rock tops reuse the supplied cave-stone grain at its native resolution, with
  three originals and three mirrored texture variants; no large polygon pattern.
- Corners combine compatible left/right support faces. Ascending approaches
  use actual neighboring cells at successive elevations; there is no slope PNG
  that silently creates traversable terrain. The authoring preview shows both.
- One existing cave-opening silhouette adapted at its native 512×512 size,
  keeping the original (256,464) anchor. The derived palette preserves shadow,
  moss and highlights and adds local edge contrast. The mountain is built from
  real blocked terrain with the small modules, not another large backdrop image.
  This is not a new hand-painted opening or a change to character scale.

`authoring-preview.png` places modules and the derived cave mouth beside the
unchanged Papafrita sheet at the battle's 0.52 actor scale. It is an authoring
comparison, not a gameplay background or proof of user visual approval.

## Rebuild and integration

Run `node scripts/author-cragmaw-rock.mjs` with the existing local dependencies.
The deterministic author writes only this directory. Terrain keeps the original
forest ground frames; only support faces and added rock joins are different.

`web/tactical/cragmawArt.ts` opts in only for `c1.cave-mouth`, in both Dev and the
real battle composition. Other map IDs retain the exact input pack object.
Collision, sight and heights still come from the authored map, not these images.

Inspect `/dev/maps.html?world=c1.cave-mouth&encounter=c1-s2-guards&preview=1` and
`/dev/story-battle.html?encounter=c1-s2-guards` at the actual camera scale before
accepting the finish. Palette/contrast adaptation cannot guarantee that the
supplied painted mountain matches every actor; record remaining mismatches.
