"""Import the supplied Canteros painted maps into chapter-one through chapter-four campaign data.

The supplied ``maps.json`` and PNG files are read-only inputs. Each PNG is
2240x1280 (280x160 reference at 8x) with a 16x8 diamond, 32px engine height
step (4 in reference space) and a per-map origin. Cells are shifted onto a
compact board starting at (1,1); the supplied neighbor graph is represented by
the map step cap (all supplied neighbor edges are orthogonal pairs whose
elevation difference is at most ``maxJump``).
"""
import json
import struct
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
SOURCE_ROOTS = {
    'c1': Path('/home/max/ds2_50_mapas_v3/DS2_Canteros_C1'),
    'c2': Path('/home/max/ds2_50_mapas_v3/DS2_Canteros_C2'),
    'c3': Path('/home/max/ds2_50_mapas_v3/DS2_Canteros_C3'),
    'c4': Path('/home/max/ds2_50_mapas_v3/DS2_Canteros_C4'),
}
if len(sys.argv) == 5:
    SOURCE_ROOTS = {key: Path(value) for key, value in zip(('c1', 'c2', 'c3', 'c4'), sys.argv[1:5])}

REFERENCE_W, REFERENCE_H = 280, 160
IMAGE_W, IMAGE_H = 2240, 1280
SCALE = IMAGE_W // REFERENCE_W
DIAMOND_W, DIAMOND_H = 16, 8
HEIGHT_STEP_ENGINE = 32
HEIGHT_STEP_REFERENCE = HEIGHT_STEP_ENGINE // SCALE

# (source/encounter id, repository map id, map file, tileset, material, ambience)
c1_defs = [
    ('c1-s1-ambush', 'c1.road-ambush', 'road-ambush.json', 'forest', 'grass',
     ['amb-bird-a', 'amb-bird-b', 'amb-bird-c', 'amb-cricket-a', 'amb-leaves-a']),
    ('c1-s1-patrol', 'c1.goblin-patrol', 'goblin-patrol.json', 'forest', 'grass',
     ['amb-bird-b', 'amb-cricket-a', 'amb-cricket-b', 'amb-leaves-a', 'amb-bird-a']),
    ('c1-s1-reinforcements', 'c1.cragmaw-reinforcements', 'cragmaw-reinforcements.json', 'forest', 'grass',
     ['amb-drip-a', 'amb-drip-b', 'amb-drip-c']),
    ('c1-s2-sentinels', 'c1.trail-bend', 'trail-bend.json', 'forest', 'grass',
     ['amb-bird-a', 'amb-cricket-a', 'amb-leaves-a', 'amb-bird-b']),
    ('c1-s2-wolves', 'c1.root-clearing', 'root-clearing.json', 'forest', 'grass',
     ['amb-cricket-b', 'amb-leaves-a', 'amb-bird-c']),
    ('c1-s2-patrol', 'c1.wide-path', 'wide-path.json', 'forest', 'grass',
     ['amb-bird-b', 'amb-cricket-a', 'amb-leaves-a', 'amb-bird-a']),
    ('c1-s2-guards', 'c1.cave-mouth', 'cave-mouth.json', 'forest', 'grass',
     ['amb-drip-a', 'amb-drip-b', 'amb-drip-c', 'amb-cricket-a']),
    ('c1-s3-interior-guards', 'c1.cave-interior', 'cave-interior.json', 'cave', 'stone',
     ['amb-drip-a', 'amb-drip-b', 'amb-cricket-a']),
    ('c1-s3-sildar-guards', 'c1.sildar-chamber', 'sildar-chamber.json', 'cave', 'stone',
     ['amb-drip-a', 'amb-drip-b', 'amb-cricket-a']),
    ('c1-s3-klarg', 'c1.klarg-chamber', 'klarg-chamber.json', 'cave', 'stone',
     ['amb-drip-a', 'amb-drip-b', 'amb-drip-c']),
]
c2_defs = [
    ('c2-s1-redbrands', 'c2.village-street', 'village-street.json', 'village', 'road',
     ['amb-bird-a', 'amb-bird-b', 'amb-leaves-a']),
    ('c2-s1-street', 'c2.village-street', 'village-street.json', 'village', 'road',
     ['amb-bird-a', 'amb-bird-b', 'amb-leaves-a']),
    ('c2-s2-entry', 'c2.street-crossing', 'street-crossing.json', 'village', 'road',
     ['amb-drip-a', 'amb-cricket-a']),
    ('c2-s2-hall', 'c2.narrow-street', 'narrow-street.json', 'village', 'road',
     ['amb-drip-b', 'amb-drip-c']),
    ('c2-s2-cells', 'c2.captains-alley', 'captains-alley.json', 'village', 'road',
     ['amb-drip-a', 'amb-cricket-a']),
    ('c2-s2-passage', 'c2.hidden-hillside-door', 'hidden-hillside-door.json', 'forest', 'grass',
     ['amb-drip-b', 'amb-drip-c']),
    ('c2-s3-upper', 'c2.hideout-passage', 'hideout-passage.json', 'dungeon', 'flagstone',
     ['amb-drip-a', 'amb-cricket-a']),
    ('c2-s3-nothic', 'c2.occupied-room', 'occupied-room.json', 'dungeon', 'flagstone',
     ['amb-drip-b', 'amb-drip-c']),
    ('c2-s3-cellar', 'c2.nothic-rift', 'nothic-rift.json', 'cave', 'stone',
     ['amb-drip-a', 'amb-cricket-a']),
    ('c2-s3-guards', 'c2.prison-passage', 'prison-passage.json', 'dungeon', 'flagstone',
     ['amb-drip-b', 'amb-drip-c']),
    ('c2-s4-clerk', 'c2.office-antechamber', 'office-antechamber.json', 'dungeon', 'flagstone',
     ['amb-drip-a', 'amb-cricket-a']),
    ('c2-s4-tunnel', 'c2.last-barricade', 'last-barricade.json', 'dungeon', 'flagstone',
     ['amb-drip-b', 'amb-drip-c']),
    ('c2-s4-glasstaff', 'c2.glasstaff-gallery', 'glasstaff-gallery.json', 'dungeon', 'flagstone',
     ['amb-drip-a', 'amb-cricket-b']),
]
c3_defs = [
    ('c3-s1-road', 'c3.north-road', 'north-road.json', 'forest', 'road',
     ['amb-cricket-b', 'amb-leaves-a', 'amb-bird-c']),
    ('c3-s1-camp', 'c3.stream-camp', 'stream-camp.json', 'forest', 'grass',
     ['amb-cricket-b', 'amb-leaves-a', 'amb-bird-c']),
    ('c3-s1-negotiated', 'c3.stone-bridge', 'stone-bridge.json', 'dungeon', 'flagstone',
     ['amb-cricket-b', 'amb-leaves-a', 'amb-bird-c']),
    ('c3-s1-alert', 'c3.hill-watch', 'hill-watch.json', 'forest', 'grass',
     ['amb-cricket-b', 'amb-leaves-a', 'amb-bird-c']),
    ('c3-s2-gate', 'c3.castle-entry', 'castle-entry.json', 'dungeon', 'flagstone',
     ['amb-drip-a', 'amb-drip-b']),
    ('c3-s2-patrol', 'c3.castle-services', 'castle-services.json', 'dungeon', 'flagstone',
     ['amb-bird-c', 'amb-leaves-a', 'amb-cricket-a']),
    ('c3-s2-hall', 'c3.north-wing', 'north-wing.json', 'dungeon', 'flagstone',
     ['amb-drip-b', 'amb-cricket-a']),
    ('c3-s2-grol', 'c3.grol-room', 'grol-room.json', 'dungeon', 'flagstone',
     ['amb-drip-b', 'amb-cricket-a']),
    ('c3-s2-gundren', 'c3.grol-room', 'grol-room.json', 'dungeon', 'flagstone',
     ['amb-drip-b', 'amb-cricket-a']),
    ('c3-s2-no-alarm', 'c3.castle-entry', 'castle-entry.json', 'dungeon', 'flagstone',
     ['amb-drip-a', 'amb-drip-b']),
    ('c3-s3a-village', 'c3.thundertree-edge', 'thundertree-edge.json', 'ruins', 'road',
     ['amb-bird-c', 'amb-leaves-a', 'amb-cricket-b']),
    ('c3-s3a-ruins', 'c3.thundertree-crossing', 'thundertree-crossing.json', 'ruins', 'road',
     ['amb-bird-c', 'amb-leaves-a', 'amb-cricket-b']),
    ('c3-s3a-cultists', 'c3.reidoth-house', 'reidoth-house.json', 'ruins', 'road',
     ['amb-bird-c', 'amb-leaves-a', 'amb-cricket-b']),
    ('c3-s3a-venomfang', 'c3.venomfang-tower', 'venomfang-tower.json', 'ruins', 'road',
     ['amb-bird-c', 'amb-cricket-a']),
    ('c3-s3b-raiders', 'c3.wyvern-road', 'wyvern-road.json', 'forest', 'road',
     ['amb-cricket-b', 'amb-leaves-a', 'amb-bird-c']),
    ('c3-s3b-camp', 'c3.hidden-rock-camp', 'hidden-rock-camp.json', 'forest', 'grass',
     ['amb-cricket-b', 'amb-leaves-a', 'amb-bird-c']),
    ('c3-s3b-brughor-gog', 'c3.brughor-chamber', 'brughor-chamber.json', 'cave', 'stone',
     ['amb-cricket-b', 'amb-leaves-a', 'amb-bird-c']),
    ('c3-s4-mercenaries', 'c3.mercenary-road', 'mercenary-road.json', 'forest', 'road',
     ['amb-bird-c', 'amb-leaves-a', 'amb-cricket-a']),
]
c4_defs = [
    ('c4-s1-galleries', 'c4.extraction-galleries', 'extraction-galleries.json', 'mine', 'stone',
     ['amb-drip-a', 'amb-drip-b']),
    ('c4-s1-entrance', 'c4.collapsed-entrance', 'collapsed-entrance.json', 'mine', 'stone',
     ['amb-drip-a', 'amb-drip-b']),
    ('c4-s1-guardians', 'c4.forgotten-guardroom', 'forgotten-guardroom.json', 'dungeon', 'flagstone',
     ['amb-drip-a', 'amb-drip-b']),
    ('c4-s2-south', 'c4.south-barracks', 'south-barracks.json', 'mine', 'stone',
     ['amb-drip-a', 'amb-drip-b']),
    ('c4-s2-north', 'c4.north-barracks', 'north-barracks.json', 'mine', 'stone',
     ['amb-drip-a', 'amb-drip-b']),
    ('c4-s2-forge', 'c4.ancient-smelter', 'ancient-smelter.json', 'mine', 'stone',
     ['amb-drip-b', 'amb-drip-c', 'amb-cricket-a']),
    ('c4-s2-mormesk', 'c4.star-cavern', 'star-cavern.json', 'mine', 'stone',
     ['amb-drip-b', 'amb-drip-c', 'amb-cricket-a']),
    ('c4-s2-spectator', 'c4.spell-forge-workshop', 'spell-forge-workshop.json', 'mine', 'stone',
     ['amb-drip-b', 'amb-drip-c', 'amb-cricket-a']),
    ('c4-s3-nezznar', 'c4.nezznar-room', 'nezznar-room.json', 'mine', 'stone',
     ['amb-drip-a', 'amb-drip-c', 'amb-cricket-b']),
]

# Chest anchors are source lattice coordinates; the importer shifts them with
# the board. M01 points to the panel beside the painted wagon/crate stack.
chest_source_cells = {
    'c1.road-ambush': (11, 16, 'wagon_01'),
    'c1.goblin-patrol': (9, 16, 'crate_stack_01'),
    'c1.cragmaw-reinforcements': (10, 9, 'crate_stack_01'),
}

# The patrol encounter's documented opening move-and-attack opportunity needs
# the two groups slightly closer than the illustrative scale markers.
placement_anchor_source_cells = {
    'c1-s2-patrol': {'party': (19, 12), 'enemy': (9, 17)},
    # On the shared M11 village map the source party marker sits on the
    # hillside terrace that is only linked to the main street across the
    # blocked banner-house roof; the party joins the fight on the main street.
    'c2-s1-street': {'party': (12, 25)},
}

# Explicit raw source-lattice cells for enemy formations that must sit on the
# open cobblestone plaza, spread across the street and away from building
# facades and roofs.
fixed_combatant_source_cells = {
    'c2-s1-redbrands': {'enemy': [(12, 18), (13, 20), (12, 20)]},
    'c2-s1-street': {'enemy': [(12, 18), (13, 20), (12, 20)]},
    'c2-s2-entry': {'enemy': [(16, 15), (17, 17), (16, 19)]},
    'c2-s2-hall': {'enemy': [(15, 12), (15, 14), (14, 15)]},
    'c2-s2-cells': {'enemy': [(14, 20), (15, 20), (16, 20)]},
}

# Source masks are approximate; cells whose painted surface is actually a vertical
# cliff face (and therefore make a token sprite appear to float in mid-air) are
# blocked while keeping the original board origin/bounds.
blocked_source_cells = {
    # M01-M10 painted scenery, props, trees and rocks audited cell by cell.
    'c1-s1-ambush': {
        (9, 13), (10, 12), (10, 13), (16, 7), (16, 11), (17, 7),
        (17, 8), (17, 9), (19, 14),
    },
    # M01-M10 painted scenery, props, trees and rocks audited cell by cell.
    'c1-s1-patrol': {
        (11, 21), (14, 18), (14, 21), (17, 14),
    },
    # M03: painted tree/bush canopies and the right-edge barrel; stone steps stay walkable.
    'c1-s1-reinforcements': {
        (12, 13), (12, 14), (12, 15), (13, 13), (13, 15), (13, 16),
        (14, 12), (14, 13), (15, 12), (15, 13), (20, 15),
    },
    # M01-M10 painted scenery, props, trees and rocks audited cell by cell.
    'c1-s2-guards': {
        (12, 11), (13, 11), (13, 12), (13, 13), (14, 10), (14, 11),
        (14, 12), (14, 13), (15, 10), (15, 11), (15, 12), (16, 11),
        (16, 12),
    },
    # M01-M10 painted scenery, props, trees and rocks audited cell by cell.
    'c1-s2-patrol': {
        (12, 15), (13, 14), (13, 15), (14, 14), (22, 10),
    },
    # M01-M10 painted scenery, props, trees and rocks audited cell by cell.
    'c1-s2-sentinels': {
        (15, 19), (20, 13),
    },
    # M01-M10 painted scenery, props, trees and rocks audited cell by cell.
    'c1-s2-wolves': {
        (9, 11), (10, 11), (10, 12), (11, 12), (13, 13), (13, 14),
        (14, 14), (14, 16), (18, 11), (18, 16), (19, 11), (22, 13),
    },
    # M01-M10 painted scenery, props, trees and rocks audited cell by cell.
    'c1-s3-interior-guards': {
        (9, 21), (11, 18), (13, 16), (13, 17), (14, 10), (15, 8),
        (15, 9),
    },
    # M01-M10 painted scenery, props, trees and rocks audited cell by cell.
    'c1-s3-klarg': {
        (10, 18), (10, 22), (12, 22), (13, 12), (13, 13), (21, 10),
        (21, 11),
    },
    # M01-M10 painted scenery, props, trees and rocks audited cell by cell.
    'c1-s3-sildar-guards': {
        (16, 18), (19, 10), (21, 9), (21, 11),
    },
    # Phandalin painted buildings (roofs, walls, windows, awnings, roof crates, wall barrels) plus the roof-separated terraces that have no painted ground link; streets stay walkable.
    'c2-s1-redbrands': {
        (5, 15), (6, 15), (6, 16), (6, 17), (7, 15), (7, 16),
        (7, 17), (8, 5), (8, 15), (8, 16), (8, 17), (9, 4),
        (9, 5), (9, 6), (10, 4), (10, 5), (10, 6), (11, 4),
        (11, 5), (11, 6), (12, 4), (13, 4), (13, 5), (14, 5),
        (14, 6), (14, 7), (14, 14), (15, 6), (15, 7), (15, 8),
        (15, 9), (15, 13), (15, 14), (16, 8), (16, 9), (17, 8),
        (17, 9), (17, 10), (17, 11), (18, 8), (18, 11), (19, 8),
        (19, 11), (19, 12), (20, 8), (20, 9), (20, 11), (20, 12),
        (21, 7), (21, 8), (21, 9), (21, 12),
    },
    # Phandalin painted buildings (roofs, walls, windows, awnings, roof crates, wall barrels) plus the roof-separated terraces that have no painted ground link; streets stay walkable.
    'c2-s2-cells': {
        (4, 18), (4, 19), (5, 15), (5, 16), (5, 17), (5, 18),
        (5, 19), (5, 20), (6, 15), (6, 16), (6, 17), (6, 18),
        (6, 19), (6, 20), (7, 18), (7, 19), (7, 20), (7, 21),
        (8, 19), (8, 20), (8, 21), (9, 19), (9, 20), (9, 21),
        (9, 22), (10, 17), (10, 18), (10, 19), (10, 20), (10, 21),
        (11, 19), (11, 20), (11, 21), (12, 20),
    },
    # Phandalin painted buildings (roofs, walls, windows, awnings, roof crates, wall barrels) plus the roof-separated terraces that have no painted ground link; streets stay walkable.
    'c2-s2-entry': {
        (7, 14), (7, 15), (7, 18), (7, 19), (8, 16), (8, 18),
        (8, 19), (9, 14), (9, 15), (9, 16), (9, 17), (9, 18),
        (9, 20), (10, 14), (10, 15), (10, 16), (10, 17), (10, 18),
        (11, 14), (11, 15), (11, 16), (11, 17), (11, 18), (12, 11),
        (12, 12),
    },
    # Phandalin painted buildings (roofs, walls, windows, awnings, roof crates, wall barrels) plus the roof-separated terraces that have no painted ground link; streets stay walkable.
    'c2-s2-hall': {
        (6, 14), (6, 15), (6, 16), (6, 17), (7, 13), (7, 14),
        (7, 15), (7, 16), (7, 17), (7, 18), (8, 13), (8, 14),
        (8, 15), (8, 16), (8, 18), (8, 19), (9, 13), (9, 14),
        (9, 18), (9, 19), (11, 6), (11, 7), (12, 4), (12, 5),
        (12, 6), (12, 7), (12, 8), (12, 9), (12, 10), (12, 11),
        (13, 4), (13, 5), (13, 6), (13, 7), (13, 10), (14, 10),
    },
    # M11-M23 painted scenery, props, trees and rocks audited cell by cell.
    'c2-s2-passage': {
        (22, 12),
    },
    # M11-M23 painted scenery, props, trees and rocks audited cell by cell.
    'c2-s3-nothic': {
        (20, 9),
    },
    # M11-M23 painted scenery, props, trees and rocks audited cell by cell.
    'c2-s3-upper': {
        (13, 11),
    },
    # M24-M41 painted scenery, props, trees and rocks audited cell by cell.
    'c3-s1-camp': {
        (9, 21), (9, 22), (10, 23), (21, 12), (22, 12),
    },
    # M24-M41 painted scenery, props, trees and rocks audited cell by cell.
    'c3-s1-negotiated': {
        (10, 24), (10, 25),
    },
    # M24-M41 painted scenery, props, trees and rocks audited cell by cell.
    'c3-s1-road': {
        (14, 27), (15, 27), (19, 15), (19, 16), (22, 8),
    },
    # M24-M41 painted scenery, props, trees and rocks audited cell by cell.
    'c3-s2-hall': {
        (15, 24),
    },
    # M24-M41 painted scenery, props, trees and rocks audited cell by cell.
    'c3-s2-patrol': {
        (17, 12),
    },
    # M24-M41 painted scenery, props, trees and rocks audited cell by cell.
    'c3-s3a-cultists': {
        (10, 15), (20, 15),
    },
    # M24-M41 painted scenery, props, trees and rocks audited cell by cell.
    'c3-s3a-venomfang': {
        (23, 10), (23, 11),
    },
    # M24-M41 painted scenery, props, trees and rocks audited cell by cell.
    'c3-s3b-brughor-gog': {
        (9, 16), (9, 17),
    },
    # M24-M41 painted scenery, props, trees and rocks audited cell by cell.
    'c3-s3b-camp': {
        (13, 19), (13, 20),
    },
    # M24-M41 painted scenery, props, trees and rocks audited cell by cell.
    'c3-s3b-raiders': {
        (11, 14), (11, 15), (11, 16), (12, 13), (12, 14), (12, 15),
        (12, 16), (13, 14), (13, 15), (15, 14),
    },
    # M24-M41 painted scenery, props, trees and rocks audited cell by cell.
    'c3-s4-mercenaries': {
        (15, 16), (16, 15), (18, 6), (19, 6), (20, 6),
    },
    # M42-M50 painted scenery, props, trees and rocks audited cell by cell.
    'c4-s1-entrance': {
        (15, 5),
    },
    # M42-M50 painted scenery, props, trees and rocks audited cell by cell.
    'c4-s1-galleries': {
        (9, 17), (16, 8), (25, 16), (26, 17),
    },
    # M42-M50 painted scenery, props, trees and rocks audited cell by cell.
    'c4-s2-forge': {
        (13, 25), (13, 26), (13, 27), (14, 12),
    },
    # M42-M50 painted scenery, props, trees and rocks audited cell by cell.
    'c4-s2-mormesk': {
        (11, 14), (12, 7), (13, 8),
    },
    # M42-M50 painted scenery, props, trees and rocks audited cell by cell.
    'c4-s2-south': {
        (14, 17), (14, 22), (18, 18), (19, 10), (19, 16), (20, 10),
        (20, 11), (20, 20), (20, 21),
    },
}

# Source masks also omitted a few painted ground panels; restore them so both
# the player-facing panel seams and the dev overlay stay continuous over walkable art.
# Keys are (source x, source y) and values are their panel elevation.
added_source_cells = {
    # M03: 2x2 z2 grass/dirt panels between the crate clearing and the stone wall.
    'c1-s1-reinforcements': {
        (11, 10): 2, (12, 10): 2, (11, 11): 2, (12, 11): 2,
    },
}

out_images = root / 'web/assets/image-maps'
alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-/:;<=>?@[]^_{|}~'

encounter_positions = {}
written_maps = {}
map_payloads = {}


def camel_name(map_file):
    return map_file.replace('.json', '')


def validate_source(definition):
    cells = definition['cells']
    if not cells:
        raise ValueError(f'No cells for {definition["id"]}')
    origin_x, origin_y = definition['origin']
    seen = set()
    for cell in cells:
        key = (cell['x'], cell['y'])
        if key in seen:
            raise ValueError(f'Duplicate panel in {definition["id"]}: {key}')
        seen.add(key)
        expected_px = origin_x + 64 * (cell['x'] - cell['y'])
        expected_py = origin_y + 32 * (cell['x'] + cell['y'] - cell['z'])
        if (cell['px'], cell['py']) != (expected_px, expected_py):
            raise ValueError(f'Projection mismatch in {definition["id"]}: {cell}')
    if definition.get('diamond') != [DIAMOND_W, DIAMOND_H]:
        raise ValueError(f'Unexpected diamond for {definition["id"]}')
    if definition.get('tileWidth') != DIAMOND_W * 8 or definition.get('tileHeight') != DIAMOND_H * 8:
        raise ValueError(f'Unexpected tile size for {definition["id"]}')
    if definition.get('heightStep') != HEIGHT_STEP_ENGINE:
        raise ValueError(f'Unexpected height step for {definition["id"]}')
    if definition.get('maxJump') != 1:
        raise ValueError(f'Unexpected maxJump for {definition["id"]}')
    # The supplied neighbor graph must equal the orthogonal graph capped at maxJump.
    by_id = {cell['id']: cell for cell in cells}
    for cell in cells:
        expected = []
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            other = by_id.get(f'{cell["x"] + dx},{cell["y"] + dy}')
            if other is not None and abs(other['z'] - cell['z']) <= definition['maxJump']:
                expected.append(other['id'])
        if sorted(cell['neighbors']) != sorted(expected):
            raise ValueError(f'Neighbor mismatch in {definition["id"]}: {cell["id"]}')
    jump_edges = set()
    for a, b in definition['jumps']:
        jump_edges.add(tuple(sorted((a, b))))
    expected_jumps = set()
    for cell in cells:
        for neighbor_id in cell['neighbors']:
            other = by_id[neighbor_id]
            if abs(other['z'] - cell['z']) == 1:
                expected_jumps.add(tuple(sorted((cell['id'], neighbor_id))))
    if jump_edges != expected_jumps:
        raise ValueError(f'Jump list mismatch in {definition["id"]}')
    return cells


def make_map(definition, map_id, map_file, tileset, material, ambience, image_name, blocked=frozenset()):
    all_cells = list(validate_source(definition))
    extras = added_source_cells.get(definition['id'], {})
    if extras:
        existing = {(cell['x'], cell['y']) for cell in all_cells}
        origin_x, origin_y = definition['origin']
        for (x, y), z in extras.items():
            if (x, y) in existing:
                raise ValueError(f'Added cell already exists in {definition["id"]}: {x},{y}')
            all_cells.append({
                'x': x, 'y': y, 'z': z,
                'px': origin_x + 64 * (x - y),
                'py': origin_y + 32 * (x + y - z),
                'id': f'{x},{y}',
            })
    cells = [cell for cell in all_cells if (cell['x'], cell['y']) not in blocked]
    source_images = Path(SOURCE_ROOTS[map_id.split('.', 1)[0]])
    image_path = source_images / definition['image']
    image = image_path.read_bytes()
    if not image.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError(f'Expected PNG for {definition["id"]}')
    width, height = struct.unpack('>II', image[16:24])
    if (width, height) != (IMAGE_W, IMAGE_H):
        raise ValueError(f'Unexpected image dimensions for {definition["id"]}: {width}x{height}')
    out_images.mkdir(parents=True, exist_ok=True)
    (out_images / image_name).write_bytes(image)

    min_x = min(cell['x'] for cell in all_cells)
    min_y = min(cell['y'] for cell in all_cells)
    max_x = max(cell['x'] for cell in all_cells)
    max_y = max(cell['y'] for cell in all_cells)
    panels = []
    for cell in cells:
        bx = cell['x'] - min_x + 1
        by = cell['y'] - min_y + 1
        panels.append({'raw_x': cell['x'], 'raw_y': cell['y'],
                       'cell': {'x': bx, 'y': by}, 'elevation': cell['z'],
                       'point': {'x': cell['px'], 'y': cell['py']}})
    board_w = (max_x - min_x + 1) + 2
    board_h = (max_y - min_y + 1) + 2
    origin_x, origin_y = definition['origin']
    # Reference-space origin may be fractional when the source pixel origin is
    # not a multiple of the 8x reference scale (chapter three/four use -347).
    def reference_origin(pixel_origin):
        return pixel_origin // SCALE if pixel_origin % SCALE == 0 else pixel_origin / SCALE

    origin = {
        'x': reference_origin(origin_x) + (DIAMOND_W // 2) * (min_x - min_y),
        'y': reference_origin(origin_y) + (HEIGHT_STEP_REFERENCE) * (min_x + min_y - 2),
    }
    # Provenance check: stored reference projection reproduces every source panel.
    by_raw = {(cell['x'], cell['y']): cell for cell in all_cells}
    for panel in panels:
        bx, by = panel['cell']['x'], panel['cell']['y']
        rx, ry = bx + min_x - 1, by + min_y - 1
        cell = by_raw[(rx, ry)]
        ref_x = origin['x'] + (bx - by) * (DIAMOND_W // 2)
        ref_y = origin['y'] + (bx + by) * (DIAMOND_H // 2) - cell['z'] * HEIGHT_STEP_REFERENCE
        if (round(ref_x * SCALE), round(ref_y * SCALE)) != (cell['px'], cell['py']):
            raise ValueError(f'Board projection mismatch in {definition["id"]}: {cell}')

    tiles = [[{'material': 'void', 'elevation': 0, 'blocked': True, 'blocksSight': False}
              for _ in range(board_w)] for _ in range(board_h)]
    for panel in panels:
        c = panel['cell']
        tiles[c['y']][c['x']] = {'material': material, 'elevation': panel['elevation'],
                                 'blocked': False, 'blocksSight': False}
    legend = {}
    rows = []
    for row in tiles:
        symbols = []
        for tile in row:
            identity = json.dumps(tile, sort_keys=True)
            symbol = next((s for s, value in legend.items() if json.dumps(value, sort_keys=True) == identity), None)
            if symbol is None:
                symbol = alphabet[len(legend)]
                legend[symbol] = tile
            symbols.append(symbol)
        rows.append(''.join(symbols))

    props = []
    chest = chest_source_cells.get(map_id) if map_id.startswith('c1.') else None
    if chest is not None:
        raw_x, raw_y, sprite = chest
        if (raw_x, raw_y) not in by_raw:
            raise ValueError(f'Chest cell is not a panel in {map_id}: {chest}')
        props.append({'cell': {'x': raw_x - min_x + 1, 'y': raw_y - min_y + 1},
                      'sprite': sprite, 'layer': 'standing'})

    payload = {
        'schemaVersion': 1,
        'id': map_id,
        'tileset': tileset,
        'ambience': ambience,
        'rows': rows,
        'legend': legend,
        'props': props,
        'maxStep': definition['maxJump'],
        'imageMap': {
            'image': image_name,
            'reference': {'width': REFERENCE_W, 'height': REFERENCE_H},
            'diamond': {'width': DIAMOND_W, 'height': DIAMOND_H},
            'origin': origin,
            'heightStep': HEIGHT_STEP_REFERENCE,
        },
    }
    out_maps = root / 'data/maps' / map_id.split('.', 1)[0]
    out_maps.mkdir(parents=True, exist_ok=True)
    (out_maps / map_file).write_text(json.dumps(payload, indent=2) + '\n')
    written_maps[map_id] = {'min_x': min_x, 'min_y': min_y,
                            'panels': panels, 'by_raw': by_raw}
    print(f'{map_id}: {len(panels)} panels, board {board_w}x{board_h}, {image_name}, maxStep {definition["maxJump"]}')
    return panels


for source_key, defs in (('c1', c1_defs), ('c2', c2_defs), ('c3', c3_defs), ('c4', c4_defs)):
    source_maps = {entry['id']: entry for entry in json.loads((SOURCE_ROOTS[source_key] / 'maps.json').read_text())}
    for encounter_id, map_id, map_file, tileset, material, ambience in defs:
        definition = source_maps.get(encounter_id)
        if definition is None:
            raise ValueError(f'Missing source map for {encounter_id}')
        if map_id in written_maps:
            # Shared map (M11/M12, M28/M33 and M31/M32 share geometry and art).
            existing = written_maps[map_id]
            source_cells = {(c['x'], c['y']): c for c in definition['cells']}
            if set(source_cells) != set(existing['by_raw']):
                raise ValueError(f'Shared map {map_id} has different cells for {encounter_id}')
            for key, cell in source_cells.items():
                if cell['z'] != existing['by_raw'][key]['z']:
                    raise ValueError(f'Shared map {map_id} has different elevation for {encounter_id}')
            panels = existing['panels']
            # Reuse source points for placement; the cells and projections are identical.
            panels = [dict(panel, point={'x': cell['px'], 'y': cell['py']})
                      for panel, cell in zip(existing['panels'],
                                             [existing['by_raw'][(p['raw_x'], p['raw_y'])] for p in existing['panels']])]
        else:
            source_image_num = definition['image'].replace('M', '').replace('.png', '')
            image_name = f'M{source_image_num}-{camel_name(map_file)}.png'
            panels = make_map(definition, map_id, map_file, tileset, material, ambience, image_name,
                              blocked_source_cells.get(encounter_id, frozenset()))
        override = placement_anchor_source_cells.get(encounter_id, {})
        party_anchor = {'x': definition['units'][0]['px'], 'y': definition['units'][0]['py']}
        enemy_anchor = {'x': definition['units'][1]['px'], 'y': definition['units'][1]['py']}
        if override:
            anchor_points = {(panel['raw_x'], panel['raw_y']): panel['point'] for panel in panels}
            for key in ('party', 'enemy'):
                if key not in override:
                    continue
                if override[key] not in anchor_points:
                    raise ValueError(f'Placement anchor is not a panel in {encounter_id}: {override[key]}')
                if key == 'party':
                    party_anchor = dict(anchor_points[override['party']])
                else:
                    enemy_anchor = dict(anchor_points[override['enemy']])
        encounter_positions[encounter_id] = {
            'panels': panels,
            'party': party_anchor,
            'enemy': enemy_anchor,
        }

# Place every existing combatant on a unique closest panel to its source anchor.
encounter_files = [
    'data/encounters/c1-stage1.json', 'data/encounters/c1-stage2.json', 'data/encounters/c1-stage3.json',
    'data/encounters/c2-campaign.json', 'data/encounters/c3-campaign.json', 'data/encounters/c4-campaign.json',
]
for encounter_file in encounter_files:
    path = root / encounter_file
    entries = json.loads(path.read_text())
    for encounter in entries:
        info = encounter_positions.get(encounter['id'])
        if info is None:
            continue
        used = set()

        def pick(anchor, prefer_ground=False):
            available = []
            for panel in info['panels']:
                key = (panel['cell']['x'], panel['cell']['y'])
                if key in used:
                    continue
                px, py = panel['point']['x'], panel['point']['y']
                distance = (px - anchor['x']) ** 2 + (py - anchor['y']) ** 2
                order = (distance, panel['elevation'], py, px) if prefer_ground else (distance, py, px)
                available.append((order, panel))
            available.sort(key=lambda item: item[0])
            chosen = available[0][1]
            used.add((chosen['cell']['x'], chosen['cell']['y']))
            return chosen

        override = placement_anchor_source_cells.get(encounter['id'], {})
        fixed = fixed_combatant_source_cells.get(encounter['id'], {})
        fixed_index = {}
        for combatant in encounter['combatants']:
            side = 'party' if combatant['side'] == 'ally' else 'enemy'
            if side in fixed:
                index = fixed_index.get(side, 0)
                if index >= len(fixed[side]):
                    raise ValueError(f'Too few fixed cells for {encounter["id"]}:{side}')
                raw = fixed[side][index]
                fixed_index[side] = index + 1
                panel = next((entry for entry in info['panels']
                              if (entry['raw_x'], entry['raw_y']) == raw), None)
                if panel is None:
                    raise ValueError(f'Fixed cell is not a panel in {encounter["id"]}: {raw}')
                key = (panel['cell']['x'], panel['cell']['y'])
                if key in used:
                    raise ValueError(f'Duplicate fixed cell in {encounter["id"]}: {raw}')
                used.add(key)
            else:
                anchor = info[side]
                panel = pick(anchor, prefer_ground=side in override)
            combatant['cell'] = dict(panel['cell'])
            combatant['elevation'] = panel['elevation']
        extra = {side: len(cells) - fixed_index.get(side, 0)
                 for side, cells in fixed.items() if fixed_index.get(side, 0) != len(cells)}
        if extra:
            raise ValueError(f'Unused fixed cells for {encounter["id"]}: {extra}')
    path.write_text(json.dumps(entries, indent=2) + '\n')
    print('Updated encounters:', encounter_file)

print('Imported Canteros chapter-one through chapter-four image maps; source files unchanged.')
