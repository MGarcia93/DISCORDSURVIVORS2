"""Extract only M03 from the supplied visual editor; never execute or rewrite it."""
import base64
import json
import re
import struct
import sys
from pathlib import Path


def literal(source, pattern):
    match = re.search(pattern, source)
    if not match:
        raise ValueError(f"Missing source literal: {pattern}")
    return json.JSONDecoder().raw_decode(source[match.end():])[0]


if len(sys.argv) != 2:
    raise SystemExit("Usage: python3 scripts/import-image-map-reference.py <DS2_Negro_Warrior.html>")

root = Path(__file__).resolve().parents[1]
source_path = Path(sys.argv[1])
source = source_path.read_text()
maps = literal(source, r"\bconst\s+maps\s*=\s*")
images = literal(source, r"\bimages\s*=\s*")
reference = maps[2]
if reference["id"] != "c1-s1-reinforcements":
    raise ValueError("The third source map is not the expected M03")
image = base64.b64decode(images[2].split(",", 1)[1])
if not image.startswith(b"\x89PNG\r\n\x1a\n"):
    raise ValueError("Expected the original PNG background")
width, height = struct.unpack(">II", image[16:24])

# The source editor uses x=8(u-v)+4, y=4(u+v). Heights already have
# screen positions in the illustration: do not subtract elevation again.
# Four source panels sat on the visible boulder pile beside the path, not on
# walkable ground. Omit them while preserving the rest of the source route.
omitted_source = {(108, 92), (116, 96), (108, 100), (124, 100)}
cells = [list(cell) for cell in reference["cells"] if tuple(cell[:2]) not in omitted_source]
original_panel_count = len(cells)
stairs = [148, 40, 0]
if not any(cell[:2] == stairs[:2] for cell in cells):
    cells.append(stairs)
# The source editor omitted the low central rock top. Its visible flat grass
# surface is a single H1 step; normal engine maxStep decides who can walk onto it.
rock_top = [[164, 48, 1], [156, 52, 1], [148, 56, 1], [140, 60, 1],
            [164, 56, 1], [156, 60, 1], [172, 60, 1], [148, 64, 1], [164, 64, 1],
            [220, 52, 1]]
# The source route omitted broad visible ground around it. Complete the lower
# clearing (H0) and the top plateau (H1), avoiding cliff faces and background.
lower_clearing = [
    [44, 116], [60, 116], [68, 112], [116, 120], [132, 120], [140, 116],
    [148, 120], [156, 116], [164, 112], [164, 120], [172, 108], [172, 116],
    [172, 124], [180, 112], [180, 120], [180, 128], [188, 116], [188, 124],
    [196, 120], [44, 124], [108, 124], [116, 128], [124, 124], [132, 128],
    [140, 124], [148, 128], [156, 124], [164, 128],
    [204, 100], [204, 108], [196, 112], [204, 116], [212, 120],
]
# Four ground gaps the user marked in red on the full map: edge left of stairs,
# diagonal strip below-left of the central rock, lower-left notch, lower-right hole.
marked_gaps = [
    [124, 44], [132, 40],
    [116, 80], [124, 84], [132, 88], [140, 92], [148, 96],
    [76, 108],
    [180, 104], [196, 104], [188, 108],
]
upper_plateau = [
    [180, 8], [156, 12], [172, 12], [188, 12], [204, 12],
    [148, 16], [164, 16], [180, 16], [196, 16], [212, 16],
    [140, 20], [156, 20], [172, 20], [188, 20], [204, 20], [220, 20],
    [180, 32], [196, 32],
]
for panel in rock_top + [[x, y, 0] for x, y in lower_clearing + marked_gaps] + [[x, y, 1] for x, y in upper_plateau]:
    if not any(cell[:2] == panel[:2] for cell in cells):
        cells.append(panel)
coordinates = []
for x, y, elevation in cells:
    u, v = (x - 4) / 16 + y / 8, y / 8 - (x - 4) / 16
    if not u.is_integer() or not v.is_integer():
        raise ValueError(f"Panel outside the source lattice: {x},{y}")
    coordinates.append((int(u), int(v), x, y, elevation))
min_u = min(cell[0] for cell in coordinates) - 1
min_v = min(cell[1] for cell in coordinates) - 1
panels = [{"cell": {"x": u - min_u, "y": v - min_v}, "point": {"x": x, "y": y},
           "elevation": elevation} for u, v, x, y, elevation in coordinates]
stair_cell = next(panel["cell"] for panel in panels if panel["point"]["x"] == stairs[0]
                  and panel["point"]["y"] == stairs[1])
metadata = {"source": source_path.name, "encounter": reference["id"],
            "reference": {"width": 280, "height": 140}, "diamond": {"width": 16, "height": 8},
            "image": {"width": width, "height": height},
            "board": {"width": max(p["cell"]["x"] for p in panels) + 2,
                      "height": max(p["cell"]["y"] for p in panels) + 2},
            "anchors": {"party": {"x": reference["units"][0][1], "y": reference["units"][0][2]},
                        "enemy": {"x": reference["units"][1][1], "y": reference["units"][1][2]}},
            "originalPanelCount": original_panel_count,
            "omittedSourcePanels": sorted([list(cell) for cell in omitted_source]),
            "addedStairPanel": stairs, "stairs": [stair_cell],
            "addedRockTopPanels": rock_top, "addedLowerClearingPanels": lower_clearing,
            "addedMarkedGaps": marked_gaps, "addedUpperPlateauPanels": upper_plateau, "panels": panels}
image_path = root / "web/assets/image-maps/m03-reference.png"
data_path = root / "web/dev/image-map/m03.json"
image_path.parent.mkdir(parents=True, exist_ok=True)
data_path.parent.mkdir(parents=True, exist_ok=True)
image_path.write_bytes(image)
data_path.write_text(json.dumps(metadata, indent=2) + "\n")
print(f"Imported M03 only: {original_panel_count} retained source panels, {len(omitted_source)} omitted, "
      f"{len(cells) - original_panel_count} added; original files unchanged")
