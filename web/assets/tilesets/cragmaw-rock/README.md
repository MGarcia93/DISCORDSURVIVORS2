# M07 natural-rock construction kit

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
