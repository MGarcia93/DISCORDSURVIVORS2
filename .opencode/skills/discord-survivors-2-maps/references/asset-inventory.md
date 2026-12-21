# Asset locations and known distinctions

This is a starting inventory, not an exhaustive or live catalog. Inspect current descriptors and PNGs before declaring a frame missing, usable or correctly scaled. Paths below are relative to the repository root; local links are relative to this reference file.

| Source | Existing resources to inspect | Important limit |
| --- | --- | --- |
| [Six biome packs](../../../../web/assets/tilesets/) | `forest`, `cave`, `dungeon`, `mine`, `ruins`, `village`: terrain and prop descriptors/images | Pack availability does not prove a particular object fits the scene or scale |
| [Architecture](../../../../web/assets/tilesets/architecture/ds2_architecture.json) | Castle walls/towers/gatehouses; cave mouth/cliffs; dungeon walls/corner/stairs/prison; ruins; mine portal/bridge/large spell forge | Suggested footprint metadata needs map alignment; artwork does not create collision |
| [Building kit V4](../../../../web/assets/tilesets/building-kit-v4/building_tiles_v4.json) | Flat/sloped roofs, wall/door/window modules, stairs in four directions, landings, walkways, corners, foundations and parapets | The fixture adapter exposes only a subset; a missing adapter entry is not missing artwork |
| [Approved M11](../../../../web/dev/phandalin/) | Original map/atlas and renderer page source | Separate Dev scene; not automatically part of the campaign or World selector |
| Supplied V8 | Urban/ruin/castle/fortification variants under `ds2_v8_urban` in the user-supplied reference folder | External originals may not be on another machine; verify location and availability |
| [Expansion art](../../../../web/assets/tilesets/expansion-props/README.md) | `waterwheel_x/y`, `bunk_x/y`, `bridge_deck`, `bridge_arch_x/y`, `bridge_parapet_x/y` | These now exist; do not request them again as absent. Programmatic finish still needs scene-specific visual acceptance |

The known reference folder is `/home/max/ds2_50_mapas_v3/`. Treat that as a last-known location, not a portable guarantee. Ask for its location only if required source files cannot be found in the authorized context. Do not alter source files there.

## Reuse versus actual gaps

- Mine `winch_01` is not a waterwheel. `bedroll_01` is not a bunk. Rope/trestle bridge imagery is not automatically a stone bridge.
- `forge_01`, `magic_forge_01` and `mine_spell_forge_large` already exist. A large industrial furnace/channel may require adaptation, but do not call all forge artwork missing.
- Castle towers, cave mouths, wall corners, roof pieces and stairs already exist across the packs. Inspect the full set, not only the currently registered subset or V8 list.
- Existing expansion bridge/wheel/bunks have a [reproducible generator](../../../../scripts/author-expansion-props.mjs) and `/dev/environment-art.html` for actor-scale inspection. Their authoring hints do not integrate them into M26/M45/M46/M47 automatically.
- Reusing the same location is valid: M11/M12 share the approved town; M31/M32 share Grol's room. Share geography without accidentally sharing encounter effects or resetting searches.

## Relevant implementation contracts

- [Map decoder](../../../../src/content/battleMap.ts): strict rows/legend, explicit prop placement and footprint checks.
- [Atlas descriptors and planning](../../../../web/tactical/tileset.ts): frames, anchors, surface/wall plans.
- [Shared painter](../../../../web/tactical/boardPainter.ts): real projection and frame drawing.
- [Battle renderer](../../../../web/tactical/screen.ts): target actor scale, camera and occlusion behavior.
- [Approved character sheets](../../../../web/characterSheets.ts): reuse the existing art and declared anchors.
- [Detailed briefs](../../../../odd/design/story-map-layouts.md) and [feature log](../../../../odd/tasks/story-map-redesign.md): narrative mapping, preserved behavior, decisions and verification state.
