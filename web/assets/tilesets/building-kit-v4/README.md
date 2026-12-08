# Supplied modular building kit V4

Imported unchanged from the user-provided `ds2_building_kit_v4` package on
2026-12-08. The external originals remain untouched. This is environment art,
not character artwork or an additional canonical encounter.

| File | SHA-256 |
| --- | --- |
| `building_tiles_v4.json` | `9657335217aae528c6755cab397776535be49736e450ceed4b5fe1df0931c869` |
| `building_tiles_v4.png` | `c7d94e135d1ffc6e723f72cac112214e90aa60ceb24e57d0b6d931df9a3e27ea` |
| `materials.png` | `7e572d286f52177ae17d5e0a66cfbb24ece882476537c3e7cf847e5c0752d683` |

The source contains 114 pieces with faces, vertices and material references.
Its atlas cells are 256×256; projection is 128×64 with a 32px height step.
The fixed PNG views already center the flat ground diamond at `(128,144)`.
They must not receive an additional half-tile vertical offset.

`web/tactical/buildingKitV4.ts` selects only the pieces needed by the isolated
climbable-building prototype: cobbles, plaza landing, flat roof, northward plaza
stairs, stone walls, door and window. Wall-top, tread-center and facade-base
anchors differ intentionally. Original PNG/JSON/material bytes are not rebuilt.

This adapter does not interpret every piece as a walkable node. Movement remains
the authored board's responsibility. Ramps, ridge profiles (`centerHeight`),
pitched roofs and overlapping floors need explicit geometry support before use;
the source `walkable` flag alone is not sufficient. The supplied README also
notes that the kit reuses V3 textures and still lacks some ornaments.
