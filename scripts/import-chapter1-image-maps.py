"""Extract chapter-one image maps from the supplied editor and author real campaign data.

The editor HTML and its embedded images are read-only inputs. The output uses the
existing schema-1 map shape plus optional imageMap projection metadata. Gameplay is
still resolved by the existing tactical engine on the generated board cells.
"""
import base64
import json
import re
import struct
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
default_html = Path('/home/max/ds2_50_mapas_v3/DS2_Negro_Warrior.html')
source_path = Path(sys.argv[1]) if len(sys.argv) > 1 else default_html
source = source_path.read_text()


def literal(text, pattern):
    match = re.search(pattern, text)
    if not match:
        raise ValueError(f'Missing source literal: {pattern}')
    return json.JSONDecoder().raw_decode(text[match.end():])[0]


maps = literal(source, r'\bconst maps\s*=\s*')
images = json.JSONDecoder().raw_decode(source[source.index('images=') + len('images='):])[0]
if len(maps) != 10 or len(images) != 10:
    raise ValueError('Expected ten chapter-one image maps')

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

# M03 visual corrections confirmed in the isolated prototype.
m03_omitted = {(108, 92), (116, 96), (108, 100), (124, 100)}
m03_added_h0 = [
    (148, 40), (44, 116), (60, 116), (68, 112), (116, 120), (132, 120), (140, 116),
    (148, 120), (156, 116), (164, 112), (164, 120), (172, 108), (172, 116), (172, 124),
    (180, 112), (180, 120), (180, 128), (188, 116), (188, 124), (196, 120), (44, 124),
    (108, 124), (116, 128), (124, 124), (132, 128), (140, 124), (148, 128), (156, 124),
    (164, 128), (204, 100), (204, 108), (196, 112), (204, 116), (212, 120),
    (124, 44), (132, 40),
    (116, 80), (124, 84), (132, 88), (140, 92), (148, 96),
    (76, 108), (180, 104), (196, 104), (188, 108),
]
m03_added_h1 = [
    (164, 48), (156, 52), (148, 56), (140, 60), (164, 56), (156, 60), (172, 60),
    (148, 64), (164, 64), (220, 52),
    (180, 8), (156, 12), (172, 12), (188, 12), (204, 12), (148, 16), (164, 16),
    (180, 16), (196, 16), (212, 16), (140, 20), (156, 20), (172, 20), (188, 20),
    (204, 20), (220, 20), (180, 32), (196, 32),
]
m03_final_cells = None  # filled below for map index 2


def corrected_m03(source_cells):
    cells = [list(cell) for cell in source_cells if tuple(cell[:2]) not in m03_omitted]
    present = {tuple(cell[:2]) for cell in cells}
    for x, y in m03_added_h0:
        if (x, y) not in present:
            cells.append([x, y, 0]); present.add((x, y))
    for x, y in m03_added_h1:
        if (x, y) not in present:
            cells.append([x, y, 1]); present.add((x, y))
    return cells


out_images = root / 'web/assets/image-maps'
out_maps = root / 'data/maps/c1'
out_images.mkdir(parents=True, exist_ok=True)
out_maps.mkdir(parents=True, exist_ok=True)
alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-/:;<=>?@[]^_{|}~'

map_payloads = {}
encounter_positions = {}
for index, ((encounter_id, map_id, map_file, tileset, material), definition, image_data) in enumerate(
        zip(map_defs, maps, images)):
    if definition['id'] != encounter_id:
        raise ValueError(f'Unexpected source map order at {index}: {definition["id"]} != {encounter_id}')
    image = base64.b64decode(image_data.split(',', 1)[1])
    if not image.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError(f'Expected PNG for {encounter_id}')
    width, height = struct.unpack('>II', image[16:24])
    if (width, height) != (1774, 887):
        raise ValueError(f'Unexpected image dimensions for {encounter_id}: {width}x{height}')
    image_name = definition['image']
    (out_images / image_name).write_bytes(image)

    source_cells = corrected_m03(definition['cells']) if index == 2 else [list(c) for c in definition['cells']]
    # The supplied editor did not enforce path adjacency. Add only the missing
    # slope/stair panels that the illustration already shows between its islands.
    bridge_panels = {
        'c1-s2-sentinels': [(212, 56, 1), (180, 32, 1)],
        'c1-s3-klarg': [(180, 64, 1), (196, 48, 1), (204, 44, 2)],
    }.get(encounter_id, [])
    present_cells = {tuple(cell[:2]) for cell in source_cells}
    for x, y, elevation in bridge_panels:
        if (x, y) not in present_cells:
            source_cells.append([x, y, elevation])
            present_cells.add((x, y))
    special = index == 6  # M07 uses the smaller 12x6 diamond / 6x3 lattice.
    diamond_w, diamond_h = (12, 6) if special else (16, 8)
    step_x, step_y = diamond_w // 2, diamond_h // 2
    offset_x, offset_y = (0, 0) if special else (4, 0)

    coordinates = []
    for x, y, elevation in source_cells:
        if (x - offset_x) % step_x or (y - offset_y) % step_y:
            raise ValueError(f'Panel off lattice in {encounter_id}: {x},{y}')
        p = (x - offset_x) // step_x
        q = (y - offset_y) // step_y
        if (p + q) % 2:
            raise ValueError(f'Panel parity invalid in {encounter_id}: {x},{y}')
        u, v = (p + q) // 2, (q - p) // 2
        coordinates.append((int(u), int(v), int(x), int(y), int(elevation)))
    if len({(x, y) for _, _, x, y, _ in coordinates}) != len(coordinates):
        raise ValueError(f'Duplicate panels in {encounter_id}')
    min_u = min(u for u, _, _, _, _ in coordinates) - 1
    min_v = min(v for _, v, _, _, _ in coordinates) - 1
    panels = []
    for u, v, x, y, elevation in coordinates:
        cx, cy = u - min_u, v - min_v
        panels.append({'cell': {'x': cx, 'y': cy}, 'point': {'x': x, 'y': y}, 'elevation': elevation})
    max_x = max(p['cell']['x'] for p in panels)
    max_y = max(p['cell']['y'] for p in panels)
    board_w, board_h = max_x + 2, max_y + 2
    origin = {
        'x': offset_x + step_x * (min_u - min_v),
        'y': offset_y + step_y * (min_u + min_v),
    }
    for panel in panels:
        cx, cy = panel['cell']['x'], panel['cell']['y']
        expected_x = origin['x'] + (cx - cy) * step_x
        expected_y = origin['y'] + (cx + cy) * step_y
        if (expected_x, expected_y) != (panel['point']['x'], panel['point']['y']):
            raise ValueError(f'Projection mismatch in {encounter_id}: {panel}')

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

    chest_prop = {
        'c1.road-ambush': (6, 11, 'wagon_01'),
        'c1.goblin-patrol': (5, 14, 'crate_stack_01'),
        'c1.cragmaw-reinforcements': (3, 13, 'crate_stack_01'),
    }.get(map_id)
    props = [] if chest_prop is None else [
        {'cell': {'x': chest_prop[0], 'y': chest_prop[1]}, 'sprite': chest_prop[2], 'layer': 'standing'},
    ]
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
            'reference': {'width': 280, 'height': 140},
            'diamond': {'width': diamond_w, 'height': diamond_h},
            'origin': origin,
        },
    }
    encounter_positions[encounter_id] = {
        'panels': panels,
        'party': {'x': definition['units'][0][1], 'y': definition['units'][0][2]},
        'enemy': {'x': definition['units'][1][1], 'y': definition['units'][1][2]},
        'board': {'width': board_w, 'height': board_h},
    }
    print(f'{map_id}: {len(panels)} panels, board {board_w}x{board_h}, {image_name}')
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

print('Imported all 10 chapter-one image maps; source HTML unchanged.')
