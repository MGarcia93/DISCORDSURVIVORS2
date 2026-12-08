import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PHANDALIN, PHANDALIN_TILES, initialPartyCells, nextCell, placementRect, sceneCell } from '../web/dev/phandalinMap.js';

test('the exact supplied V7 scene and atlas are preserved', () => {
  const hashes = {
    'map.json': '214690070421ecf86298ff1b9a733fdfb5c518824dcea1c3ffaac7a549607e21',
    'tiles.json': 'd1e984292abaf0bc1dbd69434c3cf8e292d89ac7144d18b2b7a19fad3b914458',
    'tiles.png': 'cc21685321e54f0d688686433b440853961cc89a04b48b20b0b843fb00471f05',
  };
  for (const [file, hash] of Object.entries(hashes)) {
    const bytes = readFileSync(new URL(`../web/dev/phandalin/${file}`, import.meta.url));
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(hash);
  }
  expect(PHANDALIN.placements).toHaveLength(478);
  expect(Object.keys(PHANDALIN_TILES)).toHaveLength(44);
});

test('manual movement follows every authored edge and rejects blocked or missing cells immutably', () => {
  const before = JSON.stringify(PHANDALIN);
  const seen = new Set<string>(['2,16']);
  const queue = ['2,16'];
  for (let index = 0; index < queue.length; index++) {
    const cell = sceneCell(queue[index]!)!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const moved = nextCell(cell.id, dx!, dy!);
      const id = `${cell.x + dx!},${cell.y + dy!}`;
      expect(moved?.id).toBe(cell.neighbors.includes(id) ? id : undefined);
      if (moved && !seen.has(moved.id)) { seen.add(moved.id); queue.push(moved.id); }
    }
  }
  expect(seen.size).toBe(126);
  expect(nextCell('3,0', 1, 0)).toBeUndefined();
  expect(nextCell('missing', 1, 0)).toBeUndefined();
  expect(nextCell('2,16', 1, 1)).toBeUndefined();
  expect(JSON.stringify(PHANDALIN)).toBe(before);
});

test('all supplied placement scales, offsets and anchors reach the drawing rectangle', () => {
  for (const p of PHANDALIN.placements) {
    const tile = PHANDALIN_TILES[p.tile]!;
    expect(placementRect(p)).toEqual({
      x: PHANDALIN.canvas.originX + 64 * (p.x - p.y) - tile.anchor.x * p.scale + p.dx,
      y: PHANDALIN.canvas.originY + 32 * (p.x + p.y) - 32 * p.z - tile.anchor.y * p.scale + p.dy,
      w: tile.w * p.scale, h: tile.h * p.scale,
    });
  }
});

test('the four heroes begin at distinct free authored entrance cells', () => {
  const cells = initialPartyCells();
  expect(cells).toHaveLength(4);
  expect(new Set(cells).size).toBe(4);
  for (const id of cells) {
    const cell = sceneCell(id)!;
    expect(cell.walkable && cell.zone === 'Entrada').toBe(true);
    expect(PHANDALIN.placements.some((p) => p.x === cell.x && p.y === cell.y && p.layer > 4)).toBe(false);
  }
});
