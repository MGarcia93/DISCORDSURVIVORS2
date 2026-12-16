# Campaign map generation — local preview

Status: generated, not functionally verified or visually approved. Tests, builds and typechecks were explicitly omitted under S22. M01 and the approved M07 geometry/art/deployments are preserved.

Source: the numbered briefs in `story-map-layouts.md` and the project map skill. Bare supported ground is normally walkable; only real obstacles, walls, water and absent terrain block movement. Character movement stats and combat rules are unchanged.

## Outputs

| Fight | Encounter | Map | Container | Walkable cells | Walkable heights |
| --- | --- | --- | --- | --- | --- |
| M02 | `c1-s1-patrol` | `c1.goblin-patrol` | 15×14 | 61 | 0–1 |
| M03 | `c1-s1-reinforcements` | `c1.cragmaw-reinforcements` | 15×15 | 69 | 0–2 |
| M04 | `c1-s2-sentinels` | `c1.trail-bend` | 15×16 | 68 | 0–2 |
| M05 | `c1-s2-wolves` | `c1.root-clearing` | 16×14 | 68 | 0–1 |
| M06 | `c1-s2-patrol` | `c1.wide-path` | 17×16 | 74 | 0–1 |
| M08 | `c1-s3-interior-guards` | `c1.cave-interior` | 16×17 | 81 | 0–1 |
| M09 | `c1-s3-sildar-guards` | `c1.sildar-chamber` | 15×13 | 65 | 0–1 |
| M10 | `c1-s3-klarg` | `c1.klarg-chamber` | 17×17 | 94 | 0–2 |
| M11 | `c2-s1-redbrands` | `c2.village-street` | 12×17 | 126 | 0–6 |
| M12 | `c2-s1-street` | `c2.village-street` | 12×17 | 126 | 0–6 |
| M13 | `c2-s2-entry` | `c2.street-crossing` | 17×16 | 109 | 0–3 |
| M14 | `c2-s2-hall` | `c2.narrow-street` | 17×13 | 58 | 0–1 |
| M15 | `c2-s2-cells` | `c2.captains-alley` | 16×17 | 87 | 0–2 |
| M16 | `c2-s2-passage` | `c2.hidden-hillside-door` | 17×17 | 79 | 0–2 |
| M17 | `c2-s3-upper` | `c2.hideout-passage` | 14×17 | 81 | 0–0 |
| M18 | `c2-s3-nothic` | `c2.occupied-room` | 17×14 | 98 | 0–0 |
| M19 | `c2-s3-cellar` | `c2.nothic-rift` | 17×18 | 107 | 0–1 |
| M20 | `c2-s3-guards` | `c2.prison-passage` | 18×14 | 77 | 0–0 |
| M21 | `c2-s4-clerk` | `c2.office-antechamber` | 15×17 | 84 | 0–0 |
| M22 | `c2-s4-tunnel` | `c2.last-barricade` | 17×13 | 68 | 0–0 |
| M23 | `c2-s4-glasstaff` | `c2.glasstaff-gallery` | 18×18 | 105 | 0–1 |
| M24 | `c3-s1-road` | `c3.north-road` | 18×14 | 89 | 0–1 |
| M25 | `c3-s1-camp` | `c3.stream-camp` | 18×17 | 94 | 0–1 |
| M26 | `c3-s1-negotiated` | `c3.stone-bridge` | 17×18 | 92 | 0–0 |
| M27 | `c3-s1-alert` | `c3.hill-watch` | 16×16 | 73 | 0–2 |
| M28 | `c3-s2-gate` | `c3.castle-entry` | 18×18 | 101 | 0–3 |
| M29 | `c3-s2-patrol` | `c3.castle-services` | 18×18 | 120 | 0–0 |
| M30 | `c3-s2-hall` | `c3.north-wing` | 18×13 | 65 | 0–0 |
| M31 | `c3-s2-grol` | `c3.grol-room` | 17×18 | 124 | 0–1 |
| M32 | `c3-s2-gundren` | `c3.grol-room` | 17×18 | 124 | 0–1 |
| M33 | `c3-s2-no-alarm` | `c3.castle-entry` | 18×18 | 101 | 0–3 |
| M34 | `c3-s3a-village` | `c3.thundertree-edge` | 18×18 | 110 | 0–1 |
| M35 | `c3-s3a-ruins` | `c3.thundertree-crossing` | 18×17 | 123 | 0–2 |
| M36 | `c3-s3a-cultists` | `c3.reidoth-house` | 17×17 | 87 | 0–1 |
| M37 | `c3-s3a-venomfang` | `c3.venomfang-tower` | 19×19 | 123 | 0–1 |
| M38 | `c3-s3b-raiders` | `c3.wyvern-road` | 18×15 | 94 | 0–1 |
| M39 | `c3-s3b-camp` | `c3.hidden-rock-camp` | 18×18 | 86 | 0–1 |
| M40 | `c3-s3b-brughor-gog` | `c3.brughor-chamber` | 19×18 | 134 | 0–1 |
| M41 | `c3-s4-mercenaries` | `c3.mercenary-road` | 17×14 | 88 | 0–1 |
| M42 | `c4-s1-galleries` | `c4.extraction-galleries` | 18×18 | 102 | 0–1 |
| M43 | `c4-s1-entrance` | `c4.collapsed-entrance` | 19×18 | 124 | 0–1 |
| M44 | `c4-s1-guardians` | `c4.forgotten-guardroom` | 16×13 | 86 | 0–0 |
| M45 | `c4-s2-south` | `c4.south-barracks` | 18×14 | 106 | 0–0 |
| M46 | `c4-s2-north` | `c4.north-barracks` | 17×18 | 114 | 0–0 |
| M47 | `c4-s2-forge` | `c4.ancient-smelter` | 19×18 | 109 | 0–2 |
| M48 | `c4-s2-mormesk` | `c4.star-cavern` | 20×19 | 150 | 0–1 |
| M49 | `c4-s2-spectator` | `c4.spell-forge-workshop` | 17×15 | 101 | 0–1 |
| M50 | `c4-s3-nezznar` | `c4.nezznar-room` | 18×19 | 125 | 0–0 |

## Authoring and existing assets

- Generate existing-asset architecture with `node scripts/assemble-campaign-architecture.mjs`; no source atlas is modified.
- Generate a chapter with `node --experimental-strip-types scripts/author-campaign-locations.mjs c1` (or c2/c3/c4/all).
- Refresh this data-derived manifest with `node --experimental-strip-types scripts/author-campaign-locations.mjs --manifest`.
- Natural environments reuse forest/cave/mine packs; constructed locations reuse dungeon/village/ruins, global architecture and V4 roof/wall modules.
- M26 uses existing stone bridge expansion art; M45/M46 reuse the existing bunks; M47 reuses the existing waterwheel plus mine furnaces. These are not new hand-painted assets.
- M11/M12 use the original Phandalin placements/crops/scales/offsets and walkable cells, not a flattened replacement. M31/M32 share Grol's exact room, and M28/M33 share entry/exit geometry without reflection. Encounter effects remain separate.

## Narrative precedence

- M21 includes the office beyond its antechamber because its bound script places the armed opponent inside.
- M40 is the broad firelit chamber after entering the cave, following its actual script rather than moving the fight outside for a decorative mouth.
- M41 is a road encounter with three mercenaries; the bound script does not establish a fortified gate, so no mandatory fortification is invented.
- M48 places the encounter in the western ruined quarters, while retaining both buildings inside the cavern.

## Preview and limitations

Open `/dev/maps.html` for the numbered selector, or `/dev/story-battle.html?encounter=<encounter>` using an ID above. Map hides the HUD; existing camera controls pan large scenes. Characters and global zoom are not rescaled to fit screenshots.

Eight representative overviews were captured during authoring (M03/M08/M11/M13/M26/M45/M47/M50); this is not a playthrough or proof of every route, alarm, spawn visibility or resolution. Full visual acceptance, real traversal and automated regressions remain pending. Existing enemy-art limitations remain unchanged.

## Initial deployments

### M02 — c1-s1-patrol
Map: `data/maps/c1/goblin-patrol.json`. Initial cells: `ally-1: (3,9) h0`; `ally-2: (3,8) h0`; `ally-3: (2,9) h0`; `ally-4: (4,9) h0`; `enemy-1: (9,4) h0`; `enemy-2: (9,3) h1`.

### M03 — c1-s1-reinforcements
Map: `data/maps/c1/cragmaw-reinforcements.json`. Initial cells: `ally-1: (9,10) h0`; `ally-2: (9,9) h0`; `ally-3: (8,10) h0`; `ally-4: (10,10) h0`; `enemy-1: (5,5) h1`; `enemy-2: (5,4) h1`.

### M04 — c1-s2-sentinels
Map: `data/maps/c1/trail-bend.json`. Initial cells: `ally-1: (5,10) h0`; `ally-2: (5,9) h0`; `ally-3: (4,10) h0`; `ally-4: (6,10) h0`; `enemy-1: (8,5) h0`; `enemy-2: (8,4) h1`.

### M05 — c1-s2-wolves
Map: `data/maps/c1/root-clearing.json`. Initial cells: `ally-1: (11,7) h0`; `ally-2: (11,6) h0`; `ally-3: (10,7) h0`; `ally-4: (12,7) h0`; `enemy-1: (5,5) h0`; `enemy-2: (5,4) h1`; `enemy-3: (4,5) h0`; `enemy-4: (6,5) h0`.

### M06 — c1-s2-patrol
Map: `data/maps/c1/wide-path.json`. Initial cells: `ally-1: (10,5) h0`; `ally-2: (10,4) h0`; `ally-3: (9,5) h0`; `ally-4: (11,5) h0`; `enemy-1: (6,9) h0`; `enemy-2: (6,8) h0`; `enemy-3: (5,9) h0`; `enemy-4: (7,9) h1`.

### M08 — c1-s3-interior-guards
Map: `data/maps/c1/cave-interior.json`. Initial cells: `ally-1: (4,12) h0`; `ally-2: (4,11) h0`; `ally-3: (3,12) h0`; `ally-4: (5,12) h0`; `enemy-1: (10,5) h1`; `enemy-2: (10,4) h1`; `enemy-3: (9,5) h1`.

### M09 — c1-s3-sildar-guards
Map: `data/maps/c1/sildar-chamber.json`. Initial cells: `ally-1: (3,9) h0`; `ally-2: (3,8) h0`; `ally-3: (2,9) h0`; `ally-4: (4,9) h0`; `enemy-1: (10,5) h1`; `enemy-2: (10,4) h1`; `enemy-3: (9,5) h0`.

### M10 — c1-s3-klarg
Map: `data/maps/c1/klarg-chamber.json`. Initial cells: `ally-1: (4,12) h0`; `ally-2: (4,11) h0`; `ally-3: (3,12) h0`; `ally-4: (5,12) h0`; `enemy-1: (11,5) h2`; `enemy-2: (11,4) h2`; `enemy-3: (10,5) h2`.

### M11 — c2-s1-redbrands
Map: `data/maps/c2/village-street.json`. Initial cells: `ally-1: (3,14) h0`; `ally-2: (3,13) h0`; `ally-3: (2,14) h0`; `ally-4: (4,14) h0`; `enemy-1: (5,8) h2`; `enemy-2: (5,7) h2`; `enemy-3: (4,8) h2`.

### M12 — c2-s1-street
Map: `data/maps/c2/village-street.json`. Initial cells: `ally-1: (2,9) h2`; `ally-2: (2,8) h4`; `ally-3: (1,9) h2`; `ally-4: (2,10) h2`; `enemy-1: (8,6) h3`; `enemy-2: (8,5) h3`; `enemy-3: (7,6) h3`.

### M13 — c2-s2-entry
Map: `data/maps/c2/street-crossing.json`. Initial cells: `ally-1: (4,12) h0`; `ally-2: (4,11) h0`; `ally-3: (5,12) h0`; `ally-4: (4,13) h0`; `enemy-1: (12,5) h0`; `enemy-2: (12,4) h0`; `enemy-3: (11,5) h0`.

### M14 — c2-s2-hall
Map: `data/maps/c2/narrow-street.json`. Initial cells: `ally-1: (13,4) h0`; `ally-2: (13,3) h0`; `ally-3: (14,4) h0`; `ally-4: (13,5) h0`; `enemy-1: (4,9) h0`; `enemy-2: (4,8) h0`; `enemy-3: (3,9) h0`.

### M15 — c2-s2-cells
Map: `data/maps/c2/captains-alley.json`. Initial cells: `ally-1: (11,13) h0`; `ally-2: (11,12) h0`; `ally-3: (10,13) h0`; `ally-4: (12,13) h0`; `enemy-1: (6,5) h0`; `enemy-2: (5,6) h1`; `enemy-3: (6,4) h0`.

### M16 — c2-s2-passage
Map: `data/maps/c2/hidden-hillside-door.json`. Initial cells: `ally-1: (4,13) h0`; `ally-2: (4,12) h0`; `ally-3: (3,13) h0`; `ally-4: (5,13) h0`; `enemy-1: (11,5) h2`; `enemy-2: (11,4) h2`; `enemy-3: (10,5) h2`.

### M17 — c2-s3-upper
Map: `data/maps/c2/hideout-passage.json`. Initial cells: `ally-1: (10,13) h0`; `ally-2: (10,12) h0`; `ally-3: (9,13) h0`; `ally-4: (11,13) h0`; `enemy-1: (4,4) h0`; `enemy-2: (3,4) h0`; `enemy-3: (5,4) h0`.

### M18 — c2-s3-nothic
Map: `data/maps/c2/occupied-room.json`. Initial cells: `ally-1: (4,10) h0`; `ally-2: (4,9) h0`; `ally-3: (3,10) h0`; `ally-4: (5,10) h0`; `enemy-1: (12,4) h0`; `enemy-2: (12,3) h0`; `enemy-3: (11,4) h0`.

### M19 — c2-s3-cellar
Map: `data/maps/c2/nothic-rift.json`. Initial cells: `ally-1: (11,14) h0`; `ally-2: (11,13) h0`; `ally-3: (10,14) h0`; `ally-4: (12,14) h0`; `enemy-1: (5,4) h0`; `enemy-2: (5,3) h0`.

### M20 — c2-s3-guards
Map: `data/maps/c2/prison-passage.json`. Initial cells: `ally-1: (3,10) h0`; `ally-2: (3,9) h0`; `ally-3: (2,10) h0`; `ally-4: (4,10) h0`; `enemy-1: (14,4) h0`; `enemy-2: (13,4) h0`; `enemy-3: (15,4) h0`.

### M21 — c2-s4-clerk
Map: `data/maps/c2/office-antechamber.json`. Initial cells: `ally-1: (10,13) h0`; `ally-2: (10,12) h0`; `ally-3: (9,13) h0`; `ally-4: (11,13) h0`; `enemy-1: (5,4) h0`; `enemy-2: (5,3) h0`.

### M22 — c2-s4-tunnel
Map: `data/maps/c2/last-barricade.json`. Initial cells: `ally-1: (13,4) h0`; `ally-2: (13,3) h0`; `ally-3: (12,4) h0`; `ally-4: (14,4) h0`; `enemy-1: (4,9) h0`; `enemy-2: (4,8) h0`; `enemy-3: (3,9) h0`.

### M23 — c2-s4-glasstaff
Map: `data/maps/c2/glasstaff-gallery.json`. Initial cells: `ally-1: (13,14) h0`; `ally-2: (13,13) h0`; `ally-3: (12,14) h0`; `ally-4: (14,14) h0`; `enemy-1: (5,4) h1`; `enemy-2: (6,4) h1`; `enemy-3: (5,5) h1`.

### M24 — c3-s1-road
Map: `data/maps/c3/north-road.json`. Initial cells: `ally-1: (4,10) h0`; `ally-2: (4,9) h0`; `ally-3: (3,10) h0`; `ally-4: (5,10) h0`; `enemy-1: (13,4) h0`; `enemy-2: (13,3) h0`; `enemy-3: (12,4) h0`.

### M25 — c3-s1-camp
Map: `data/maps/c3/stream-camp.json`. Initial cells: `ally-1: (13,13) h0`; `ally-2: (13,12) h0`; `ally-3: (12,13) h0`; `ally-4: (14,13) h0`; `enemy-1: (5,5) h1`; `enemy-2: (5,4) h1`; `enemy-3: (4,5) h1`.

### M26 — c3-s1-negotiated
Map: `data/maps/c3/stone-bridge.json`. Initial cells: `ally-1: (11,14) h0`; `ally-2: (11,13) h0`; `ally-3: (10,14) h0`; `ally-4: (12,14) h0`; `enemy-1: (5,4) h0`; `enemy-2: (5,3) h0`; `enemy-3: (4,4) h0`.

### M27 — c3-s1-alert
Map: `data/maps/c3/hill-watch.json`. Initial cells: `ally-1: (10,10) h0`; `ally-2: (10,9) h0`; `ally-3: (9,10) h0`; `ally-4: (11,10) h0`; `enemy-1: (6,6) h1`; `enemy-2: (5,6) h1`; `enemy-3: (7,6) h1`.

### M28 — c3-s2-gate
Map: `data/maps/c3/castle-entry.json`. Initial cells: `ally-1: (12,13) h0`; `ally-2: (12,12) h0`; `ally-3: (11,13) h0`; `ally-4: (13,13) h0`; `enemy-1: (6,6) h2`; `enemy-2: (5,6) h0`; `enemy-3: (7,6) h2`.

### M29 — c3-s2-patrol
Map: `data/maps/c3/castle-services.json`. Initial cells: `ally-1: (12,14) h0`; `ally-2: (12,13) h0`; `ally-3: (11,14) h0`; `ally-4: (13,14) h0`; `enemy-1: (5,4) h0`; `enemy-2: (5,3) h0`; `enemy-3: (4,4) h0`.

### M30 — c3-s2-hall
Map: `data/maps/c3/north-wing.json`. Initial cells: `ally-1: (4,9) h0`; `ally-2: (4,8) h0`; `ally-3: (3,9) h0`; `ally-4: (5,9) h0`; `enemy-1: (13,4) h0`; `enemy-2: (12,4) h0`; `enemy-3: (14,4) h0`.

### M31 — c3-s2-grol
Map: `data/maps/c3/grol-room.json`. Initial cells: `ally-1: (11,14) h0`; `ally-2: (11,13) h0`; `ally-3: (10,14) h0`; `ally-4: (12,14) h0`; `enemy-1: (6,4) h1`; `enemy-2: (6,3) h1`; `enemy-3: (5,4) h1`.

### M32 — c3-s2-gundren
Map: `data/maps/c3/grol-room.json`. Initial cells: `ally-1: (10,11) h0`; `ally-2: (10,10) h0`; `ally-3: (9,11) h0`; `ally-4: (11,11) h0`; `enemy-1: (6,4) h1`; `enemy-2: (6,3) h1`; `enemy-3: (5,4) h1`.

### M33 — c3-s2-no-alarm
Map: `data/maps/c3/castle-entry.json`. Initial cells: `ally-1: (7,5) h0`; `ally-2: (6,6) h2`; `ally-3: (7,4) h0`; `ally-4: (8,5) h0`; `enemy-1: (12,13) h0`; `enemy-2: (12,12) h0`; `enemy-3: (11,13) h0`.

### M34 — c3-s3a-village
Map: `data/maps/c3/thundertree-edge.json`. Initial cells: `ally-1: (12,14) h0`; `ally-2: (12,13) h0`; `ally-3: (11,14) h0`; `ally-4: (13,14) h0`; `enemy-1: (5,5) h1`; `enemy-2: (5,4) h0`; `enemy-3: (4,5) h1`.

### M35 — c3-s3a-ruins
Map: `data/maps/c3/thundertree-crossing.json`. Initial cells: `ally-1: (4,13) h0`; `ally-2: (4,12) h0`; `ally-3: (3,13) h0`; `ally-4: (5,13) h0`; `enemy-1: (12,4) h0`; `enemy-2: (12,3) h0`; `enemy-3: (11,4) h0`.

### M36 — c3-s3a-cultists
Map: `data/maps/c3/reidoth-house.json`. Initial cells: `ally-1: (11,13) h0`; `ally-2: (11,12) h0`; `ally-3: (10,13) h0`; `ally-4: (12,13) h0`; `enemy-1: (6,7) h1`; `enemy-2: (5,7) h1`; `enemy-3: (7,7) h1`.

### M37 — c3-s3a-venomfang
Map: `data/maps/c3/venomfang-tower.json`. Initial cells: `ally-1: (14,15) h0`; `ally-2: (14,14) h0`; `ally-3: (13,15) h0`; `ally-4: (15,15) h0`; `enemy-1: (6,5) h1`; `enemy-2: (6,4) h1`.

### M38 — c3-s3b-raiders
Map: `data/maps/c3/wyvern-road.json`. Initial cells: `ally-1: (14,4) h0`; `ally-2: (14,3) h0`; `ally-3: (13,4) h0`; `ally-4: (15,4) h0`; `enemy-1: (4,10) h0`; `enemy-2: (4,9) h0`; `enemy-3: (3,10) h0`.

### M39 — c3-s3b-camp
Map: `data/maps/c3/hidden-rock-camp.json`. Initial cells: `ally-1: (12,14) h0`; `ally-2: (12,13) h0`; `ally-3: (11,14) h0`; `ally-4: (13,14) h0`; `enemy-1: (5,5) h1`; `enemy-2: (6,5) h1`; `enemy-3: (5,6) h1`; `enemy-4: (4,4) h1`.

### M40 — c3-s3b-brughor-gog
Map: `data/maps/c3/brughor-chamber.json`. Initial cells: `ally-1: (4,14) h0`; `ally-2: (4,13) h0`; `ally-3: (3,14) h0`; `ally-4: (5,14) h0`; `enemy-1: (12,5) h1`; `enemy-2: (12,4) h1`.

### M41 — c3-s4-mercenaries
Map: `data/maps/c3/mercenary-road.json`. Initial cells: `ally-1: (4,10) h0`; `ally-2: (4,9) h0`; `ally-3: (3,10) h0`; `ally-4: (5,10) h0`; `enemy-1: (12,4) h0`; `enemy-2: (12,3) h0`; `enemy-3: (11,4) h1`.

### M42 — c4-s1-galleries
Map: `data/maps/c4/extraction-galleries.json`. Initial cells: `ally-1: (5,4) h1`; `ally-2: (5,3) h1`; `ally-3: (4,4) h1`; `ally-4: (6,4) h1`; `enemy-1: (13,13) h0`; `enemy-2: (13,12) h0`; `enemy-3: (12,13) h0`.

### M43 — c4-s1-entrance
Map: `data/maps/c4/collapsed-entrance.json`. Initial cells: `ally-1: (4,12) h0`; `ally-2: (4,11) h0`; `ally-3: (3,12) h0`; `ally-4: (5,12) h0`; `enemy-1: (13,5) h1`; `enemy-2: (13,4) h1`; `enemy-3: (12,5) h1`; `enemy-4: (14,5) h1`.

### M44 — c4-s1-guardians
Map: `data/maps/c4/forgotten-guardroom.json`. Initial cells: `ally-1: (12,3) h0`; `ally-2: (12,5) h0`; `ally-3: (11,3) h0`; `ally-4: (13,3) h0`; `enemy-1: (4,8) h0`; `enemy-2: (4,7) h0`; `enemy-3: (3,8) h0`.

### M45 — c4-s2-south
Map: `data/maps/c4/south-barracks.json`. Initial cells: `ally-1: (3,10) h0`; `ally-2: (3,9) h0`; `ally-3: (2,10) h0`; `ally-4: (4,10) h0`; `enemy-1: (14,4) h0`; `enemy-2: (14,3) h0`; `enemy-3: (13,4) h0`.

### M46 — c4-s2-north
Map: `data/maps/c4/north-barracks.json`. Initial cells: `ally-1: (11,14) h0`; `ally-2: (11,13) h0`; `ally-3: (10,14) h0`; `ally-4: (12,14) h0`; `enemy-1: (6,4) h0`; `enemy-2: (6,3) h0`; `enemy-3: (7,4) h0`.

### M47 — c4-s2-forge
Map: `data/maps/c4/ancient-smelter.json`. Initial cells: `ally-1: (4,14) h0`; `ally-2: (4,13) h0`; `ally-3: (3,14) h0`; `ally-4: (5,14) h0`; `enemy-1: (12,6) h1`; `enemy-2: (10,5) h0`; `enemy-3: (11,6) h1`.

### M48 — c4-s2-mormesk
Map: `data/maps/c4/star-cavern.json`. Initial cells: `ally-1: (13,15) h0`; `ally-2: (13,14) h0`; `ally-3: (12,15) h0`; `ally-4: (14,15) h0`; `enemy-1: (6,4) h1`; `enemy-2: (5,5) h1`; `enemy-3: (7,5) h1`.

### M49 — c4-s2-spectator
Map: `data/maps/c4/spell-forge-workshop.json`. Initial cells: `ally-1: (13,4) h0`; `ally-2: (13,3) h0`; `ally-3: (12,4) h0`; `ally-4: (14,4) h0`; `enemy-1: (5,8) h0`.

### M50 — c4-s3-nezznar
Map: `data/maps/c4/nezznar-room.json`. Initial cells: `ally-1: (12,15) h0`; `ally-2: (12,14) h0`; `ally-3: (11,15) h0`; `ally-4: (13,15) h0`; `enemy-1: (5,5) h0`; `enemy-2: (5,4) h0`.
