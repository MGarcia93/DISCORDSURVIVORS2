"""Import the supplied chapter-one painted maps into real campaign data.

The supplied ``maps.json`` and PNG files are read-only inputs. Each map is
exported at 2240x1280 (280x160 reference, 8x scale) with a regular 16x8
diamond, 4px height step in reference space (32px in engine space). The output
uses the existing schema-1 map shape plus optional ``imageMap`` projection
metadata. Gameplay is still resolved by the existing tactical engine.
"""
import json
import struct
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
default_source = Path('/home/max/ds2_50_mapas_v3/DS2_Bosque (1)')
source_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else default_source
maps_path = source_dir / 'maps.json'

REFERENCE_W, REFERENCE_H = 280, 160
IMAGE_W, IMAGE_H = 2240, 1280
SCALE = IMAGE_W // REFERENCE_W
DIAMOND_W, DIAMOND_H = 16, 8
HEIGHT_STEP_ENGINE = 32
HEIGHT_STEP_REFERENCE = HEIGHT_STEP_ENGINE // SCALE

map_defs = [
    ('c1-s1-ambush', 'c1.road-ambush', 'road-ambush.json', 'forest', 'grass'),
    ('c1-s1-patrol', 'c1.goblin-patrol', 'goblin-patrol.json', 'forest', 'grass'),
    ('c1-s1-reinforcements', 'c1.cragmaw-reinforcements', 'cragmaw-reinforcements.json', 'forest', 'grass'),
    ('c1-s2-sentinels', 'c1.trail-bend', 'trail-bend.json', 'forest', 'grass'),
    ('c1-s2-wolves', 'c1.root-clearing', 'root-clearing.json', 'forest', 'grass'),
    ('c1-s2-patrol', 'c1.wide-path', 'wide-path.json', 'forest', 'grass'),
    ('c1-s2-guards', 'c1.cave-mouth', 'cave-mouth.json', 'forest', 'grass'),
    ('c1-s3-interior-guards', 'c1.cave-interior', 'cave-interior.json', 'cave', 'stone'),
    ('c1-s3-sildar-guards', 'c1.sildar-chamber', 'sildar-chamber.json', 'cave', 'stone'),
    ('c1-s3-klarg', 'c1.klarg-chamber', 'klarg-chamber.json', 'cave', 'stone'),
]

html_ambience = {
    'c1-s1-ambush': ['amb-bird-a', 'amb-bird-b', 'amb-bird-c', 'amb-cricket-a', 'amb-leaves-a'],
    'c1-s1-patrol': ['amb-bird-b', 'amb-cricket-a', 'amb-cricket-b', 'amb-leaves-a', 'amb-bird-a'],
    'c1-s1-reinforcements': ['amb-drip-a', 'amb-drip-b', 'amb-drip-c'],
    'c1-s2-sentinels': ['amb-bird-a', 'amb-cricket-a', 'amb-leaves-a', 'amb-bird-b'],
    'c1-s2-wolves': ['amb-cricket-b', 'amb-leaves-a', 'amb-bird-c'],
    'c1-s2-patrol': ['amb-bird-b', 'amb-cricket-a', 'amb-leaves-a', 'amb-bird-a'],
    'c1-s2-guards': ['amb-drip-a', 'amb-drip-b', 'amb-drip-c', 'amb-cricket-a'],
    'c1-s3-interior-guards': ['amb-drip-a', 'amb-drip-b', 'amb-cricket-a'],
    'c1-s3-sildar-guards': ['amb-drip-a', 'amb-drip-b', 'amb-cricket-a'],
    'c1-s3-klarg': ['amb-drip-a', 'amb-drip-b', 'amb-drip-c'],
}

# Chest anchors sit on the supplied scene's visible wagon/crate stack. Values
# are the source maps.json lattice coordinates; they are shifted with the board.
chest_cells = {
    'c1.road-ambush': (11, 15, 'wagon_01'),
    'c1.goblin-patrol': (9, 16, 'crate_stack_01'),
    'c1.cragmaw-reinforcements': (10, 9, 'crate_stack_01'),
}

# Painted props (wagons, crates, barrels, log piles/barricades) are climbable
# elevated surfaces. The supplied export left some prop panels absent and the
# rest flat; add/raise their footprints one level above the painted ground.
level_overrides = {
    'c1-s1-ambush': {
        (10, 13): 2, (10, 14): 2,
        (11, 13): 2, (11, 14): 2,
        (12, 14): 2,
        (11, 15): 1,
        (12, 15): 1, (12, 16): 1,
        (13, 16): 1,
    },
    'c1-s1-patrol': {
        (14, 21): 1, (21, 9): 1,
        (10, 21): 1,
    },
    'c1-s1-reinforcements': {
        (10, 20): 1, (20, 10): 1, (20, 15): 1,
        (12, 21): 1,
        (10, 9): 3, (10, 10): 3, (11, 9): 3,
    },
    'c1-s2-sentinels': {
        (20, 13): 1,
    },
    'c1-s2-wolves': {
        (11, 21): 1, (12, 21): 1,
    },
    'c1-s2-patrol': {
        (11, 13): 2, (11, 14): 2, (12, 13): 2,
        (15, 14): 1, (15, 15): 1, (16, 14): 1,
        (18, 16): 1, (18, 17): 1, (19, 16): 1,
        (14, 15): 2, (16, 13): 1,
        (8, 21): 1, (22, 10): 1,
        (14, 21): 1, (22, 14): 1,
    },
    'c1-s2-guards': {
        (9, 21): 2, (20, 12): 1,
    },
    'c1-s3-interior-guards': {
        (11, 24): 1,
    },
    'c1-s3-sildar-guards': {
        (9, 21): 1, (12, 21): 1,
        (21, 9): 2,
        (16, 18): 1, (16, 19): 1, (17, 18): 1, (17, 19): 1,
        (19, 11): 2, (19, 12): 2, (20, 11): 2,
    },
    'c1-s3-klarg': {
        (10, 22): 1, (11, 22): 1, (13, 22): 1,
        (13, 13): 2, (13, 14): 2, (14, 13): 2,
        (19, 8): 3, (19, 9): 3, (20, 8): 3,
        (21, 11): 2,
    },
}

# Painted natural obstacles (tree canopies/trunks, roots/logs, rock cliffs,
# flower bushes) overlap these open panels; block them instead of letting
# characters stand on top of scenery. Man-made climbable props stay in
# level_overrides.
removed_cells = {
    'c1-s1-ambush': {(10, 21), (18, 12)},
    'c1-s1-patrol': {(8, 21), (14, 17), (15, 17), (16, 14), (17, 14)},
    'c1-s1-reinforcements': {
        (12, 13), (13, 13), (14, 13), (15, 13),
        (13, 12), (14, 12), (15, 12),
        (12, 14), (12, 15), (13, 15),
        (16, 13), (17, 10),
    },
    'c1-s2-sentinels': {(18, 14), (21, 9)},
    'c1-s2-wolves': {
        (10, 12), (10, 13), (11, 12), (12, 12), (12, 13),
        (13, 12), (13, 13), (13, 14), (14, 14), (14, 15), (14, 16),
        (15, 14), (18, 16),
    },
    'c1-s2-guards': {
        (11, 19), (11, 20),
        (13, 11), (13, 12), (14, 12), (14, 13), (14, 14),
        (15, 12), (15, 13), (15, 14), (15, 15),
        (16, 12), (16, 13),
        (18, 8), (18, 9), (18, 12), (19, 8), (19, 9), (19, 10),
        (12, 21), (20, 13), (9, 13), (10, 13),
    },
}

# The supplied unit markers are scale examples. For the patrol encounter their
# full separation leaves Negro no opening move-and-attack; start both groups one
# short step inward along the painted path, preserving the documented tactic.
placement_anchor_cells = {
    'c1-s2-patrol': {'party': (12, 3), 'enemy': (2, 8)},
}

out_images = root / 'web/assets/image-maps'
out_maps = root / 'data/maps/c1'
out_images.mkdir(parents=True, exist_ok=True)
out_maps.mkdir(parents=True, exist_ok=True)
alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-/:;<=>?@[]^_{|}~'

source_maps = json.loads(maps_path.read_text())
if len(source_maps) != len(map_defs):
    raise ValueError(f'Expected {len(map_defs)} chapter-one maps, found {len(source_maps)}')

map_payloads = {}
encounter_positions = {}
for index, ((encounter_id, map_id, map_file, tileset, material), definition) in enumerate(
        zip(map_defs, source_maps)):
    if definition['id'] != encounter_id:
        raise ValueError(f'Unexpected source map order at {index}: {definition["id"]} != {encounter_id}')
    image_path = source_dir / definition['image']
    image = image_path.read_bytes()
    if not image.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError(f'Expected PNG for {encounter_id}')
    width, height = struct.unpack('>II', image[16:24])
    if (width, height) != (IMAGE_W, IMAGE_H):
        raise ValueError(f'Unexpected image dimensions for {encounter_id}: {width}x{height}')
    if definition.get('diamond') != [DIAMOND_W, DIAMOND_H]:
        raise ValueError(f'Unexpected diamond for {encounter_id}: {definition.get("diamond")}')
    if definition.get('tileWidth') != DIAMOND_W * 8 or definition.get('tileHeight') != DIAMOND_H * 8:
        raise ValueError(f'Unexpected tile size for {encounter_id}')
    if definition.get('heightStep') != HEIGHT_STEP_ENGINE:
        raise ValueError(f'Unexpected height step for {encounter_id}')

    image_name = f'M{index + 1:02d}-{map_id.split(".", 1)[1]}.png'
    (out_images / image_name).write_bytes(image)

    source_cells = definition['cells']
    if not source_cells:
        raise ValueError(f'No cells for {encounter_id}')
    seen_source = set()
    cells_by_xy = {}
    for cell in source_cells:
        key = (cell['x'], cell['y'])
        if key in seen_source:
            raise ValueError(f'Duplicate panel in {encounter_id}: {key}')
        seen_source.add(key)
        expected_px = 1120 + 64 * (cell['x'] - cell['y'])
        expected_py = -224 + 32 * (cell['x'] + cell['y'] - cell['z'])
        if (cell['px'], cell['py']) != (expected_px, expected_py):
            raise ValueError(f'Projection mismatch in {encounter_id}: {cell}')
        cells_by_xy[key] = {'x': cell['x'], 'y': cell['y'], 'z': cell['z']}
    for (raw_x, raw_y), elevation in level_overrides.get(encounter_id, {}).items():
        cells_by_xy[(raw_x, raw_y)] = {'x': raw_x, 'y': raw_y, 'z': elevation}
    for raw_x, raw_y in removed_cells.get(encounter_id, set()):
        cells_by_xy.pop((raw_x, raw_y), None)
    cells = list(cells_by_xy.values())
    for cell in cells:
        cell['px'] = 1120 + 64 * (cell['x'] - cell['y'])
        cell['py'] = -224 + 32 * (cell['x'] + cell['y'] - cell['z'])

    min_x = min(cell['x'] for cell in cells)
    min_y = min(cell['y'] for cell in cells)
    panels = []
    for cell in cells:
        board_x = cell['x'] - min_x + 1
        board_y = cell['y'] - min_y + 1
        panels.append({
            'cell': {'x': board_x, 'y': board_y},
            'elevation': cell['z'],
            'point': {'x': cell['px'], 'y': cell['py']},
        })
    panels.sort(key=lambda panel: (panel['cell']['y'], panel['cell']['x']))
    board_w = max(panel['cell']['x'] for panel in panels) + 2
    board_h = max(panel['cell']['y'] for panel in panels) + 2
    # Source image formula: px = 1120 + 64(x-y), py = -224 + 32(x+y-z).
    # In reference space (image / 8): x = 140 + 8(x-y), y = -28 + 4(x+y-z).
    origin = {
        'x': REFERENCE_W // 2 + (DIAMOND_W // 2) * (min_x - min_y),
        'y': -224 // SCALE + HEIGHT_STEP_REFERENCE * (min_x + min_y - 2),
    }
    # Provenance check: the stored projection must reproduce every source panel.
    by_source = cells_by_xy
    for panel in panels:
        bx, by = panel['cell']['x'], panel['cell']['y']
        x, y = bx + min_x - 1, by + min_y - 1
        cell = by_source[(x, y)]
        ref_x = origin['x'] + (bx - by) * (DIAMOND_W // 2)
        ref_y = origin['y'] + (bx + by) * (DIAMOND_H // 2) - cell['z'] * HEIGHT_STEP_REFERENCE
        if (round(ref_x * SCALE), round(ref_y * SCALE)) != (cell['px'], cell['py']):
            raise ValueError(f'Board projection mismatch in {encounter_id}: {cell}')

    # Encode board cells as the existing schema-1 rows/legend contract.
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
    chest = chest_cells.get(map_id)
    if chest is not None:
        raw_x, raw_y, sprite = chest
        if (raw_x, raw_y) not in by_source:
            raise ValueError(f'Chest cell is not a panel in {map_id}: {chest}')
        props.append({'cell': {'x': raw_x - min_x + 1, 'y': raw_y - min_y + 1},
                      'sprite': sprite, 'layer': 'standing'})

    map_payloads[map_id] = {
        'schemaVersion': 1,
        'id': map_id,
        'tileset': tileset,
        'ambience': html_ambience[encounter_id],
        'rows': rows,
        'legend': legend,
        'props': props,
        'imageMap': {
            'image': image_name,
            'reference': {'width': REFERENCE_W, 'height': REFERENCE_H},
            'diamond': {'width': DIAMOND_W, 'height': DIAMOND_H},
            'origin': origin,
            'heightStep': HEIGHT_STEP_REFERENCE,
        },
    }
    units = definition['units']
    panel_points = {(panel['cell']['x'], panel['cell']['y']): panel['point'] for panel in panels}
    override = placement_anchor_cells.get(encounter_id)
    if override is None:
        party_point = {'x': units[0]['px'], 'y': units[0]['py']}
        enemy_point = {'x': units[1]['px'], 'y': units[1]['py']}
    else:
        for key in ('party', 'enemy'):
            if override[key] not in panel_points:
                raise ValueError(f'Placement anchor is not a panel in {encounter_id}: {override[key]}')
        party_point = panel_points[override['party']]
        enemy_point = panel_points[override['enemy']]
    encounter_positions[encounter_id] = {
        'panels': panels,
        'party': party_point,
        'enemy': enemy_point,
        'board': {'width': board_w, 'height': board_h},
    }
    chest_note = ''
    if chest is not None:
        chest_note = f', chest {chest[0] - min_x + 1},{chest[1] - min_y + 1}'
    print(f'{map_id}: {len(panels)} panels, board {board_w}x{board_h}, {image_name}{chest_note}')
    (out_maps / map_file).write_text(json.dumps(map_payloads[map_id], indent=2) + '\n')

# Place every existing combatant on a unique closest panel to its source anchor.
encounter_files = ['data/encounters/c1-stage1.json', 'data/encounters/c1-stage2.json', 'data/encounters/c1-stage3.json']
for encounter_file in encounter_files:
    path = root / encounter_file
    entries = json.loads(path.read_text())
    for encounter in entries:
        info = encounter_positions.get(encounter['id'])
        if info is None:
            continue
        used = set()

        def pick(anchor):
            available = []
            for panel in info['panels']:
                key = (panel['cell']['x'], panel['cell']['y'])
                if key in used:
                    continue
                px, py = panel['point']['x'], panel['point']['y']
                distance = (px - anchor['x']) ** 2 + (py - anchor['y']) ** 2
                available.append((distance, py, px, panel))
            available.sort(key=lambda item: (item[0], item[1], item[2]))
            chosen = available[0][3]
            used.add((chosen['cell']['x'], chosen['cell']['y']))
            return chosen

        for combatant in encounter['combatants']:
            anchor = info['party'] if combatant['side'] == 'ally' else info['enemy']
            panel = pick(anchor)
            combatant['cell'] = dict(panel['cell'])
            combatant['elevation'] = panel['elevation']
    path.write_text(json.dumps(entries, indent=2) + '\n')
    print('Updated encounters:', encounter_file)

print('Imported all 10 chapter-one image maps; supplied source files unchanged.')
