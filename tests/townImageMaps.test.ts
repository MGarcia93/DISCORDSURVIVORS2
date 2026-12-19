import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { loadBattleMap } from '../src/content/battleMap.js';
import { canTraverseStep } from '../src/combat/board.js';
import { storyBattleSetups } from '../web/app/storyBattles.js';

const townMaps = [
  {
    file: 'c2/village-street',
    blocked: [
      [4, 12], [5, 12], [5, 13], [5, 14], [6, 12], [6, 13], [6, 14], [7, 2], [7, 12], [7, 13], [7, 14],
      [8, 1], [8, 2], [8, 3], [9, 1], [9, 2], [9, 3], [10, 1], [10, 2], [10, 3],
      [13, 11], [14, 6], [14, 10], [14, 11],
      [18, 5], [19, 5], [19, 6], [20, 4], [20, 5], [20, 6],
      // right hillside street/terraces: only linked to the main street by the removed roofs
      [11, 1], [12, 1], [12, 2], [13, 2], [13, 3], [13, 4], [14, 3], [14, 4], [14, 5],
      [15, 5], [15, 6], [16, 5], [16, 6], [16, 7], [16, 8], [17, 5], [17, 8],
      [18, 8], [18, 9], [19, 8], [19, 9], [20, 9],
    ],
    open: [[10, 22, 0], [11, 18, 0], [12, 15, 0]], // main street
  },
  {
    file: 'c2/street-crossing',
    blocked: [
      [2, 13], [2, 14], [2, 17], [2, 18], [3, 15], [3, 17], [3, 18],
      [4, 13], [4, 14], [4, 15], [4, 16], [4, 17], [4, 19],
      [5, 13], [5, 14], [5, 15], [5, 16], [5, 17],
      [6, 13], [6, 14], [6, 15], [6, 16], [6, 17], [7, 10], [7, 11],
    ],
    open: [
      [9, 24, 0], [11, 18, 0], // street
      [2, 19, 3], [3, 19, 3], // painting terrace beside the house wall
    ],
  },
  {
    file: 'c2/narrow-street',
    blocked: [
      [1, 12], [1, 13], [1, 14], [1, 15],
      [2, 11], [2, 12], [2, 13], [2, 14], [2, 15], [2, 16],
      [3, 11], [3, 12], [3, 13], [3, 14], [3, 16], [3, 17],
      [4, 11], [4, 12], [4, 16], [4, 17],
      [6, 4], [6, 5], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6], [7, 7], [7, 8], [7, 9],
      [8, 2], [8, 3], [8, 4], [8, 5], [8, 8], [9, 8],
    ],
    open: [[6, 21, 0], [9, 14, 0], [2, 18, 2], [8, 9, 3]],
  },
  {
    file: 'c2/captains-alley',
    blocked: [
      [5, 13], [5, 14], [6, 13], [6, 14],
      [7, 11], [7, 12], [7, 13], [7, 14], [7, 15],
      [8, 13], [8, 14], [8, 15], [9, 14],
      // upper-left terrace: only linked to the plaza by the removed roof
      [1, 12], [1, 13], [2, 9], [2, 10], [2, 11], [2, 12], [2, 13], [2, 14],
      [3, 9], [3, 10], [3, 11], [3, 12], [3, 13], [3, 14],
      [4, 12], [4, 13], [4, 14], [4, 15], [5, 15], [6, 15], [6, 16],
    ],
    open: [[16, 15, 0], [11, 14, 0], [9, 15, 1]], // plaza
  },
] as const;

const townEncounters = [
  'c2-s1-redbrands', 'c2-s1-street', 'c2-s2-entry', 'c2-s2-hall', 'c2-s2-cells',
] as const;

test('Phandalin town roofs, walls and roof-separated terraces are blocked while street panels stay walkable and connected', () => {
  for (const info of townMaps) {
    const source = JSON.parse(readFileSync(`data/maps/${info.file}.json`, 'utf8'));
    const map = loadBattleMap(source);
    expect(map.imageMap, map.id).toBeDefined();
    const tileAt = (x: number, y: number) =>
      map.terrain.tiles.find((tile) => tile.cell.x === x && tile.cell.y === y)!;
    for (const [x, y] of info.blocked) {
      expect(tileAt(x, y).blocked, `${map.id}:${x},${y}`).toBe(true);
    }
    for (const [x, y, elevation] of info.open) {
      expect(tileAt(x, y).blocked, `${map.id}:${x},${y}`).toBe(false);
      expect(tileAt(x, y).elevation, `${map.id}:${x},${y}`).toBe(elevation);
    }
    const openTiles = map.terrain.tiles.filter((tile) => !tile.blocked);
    const tiles = new Map(openTiles.map((tile) => [`${tile.cell.x},${tile.cell.y}`, tile]));
    const first = openTiles[0]!.cell;
    const seen = new Set([`${first.x},${first.y}`]);
    const queue = [first];
    for (let index = 0; index < queue.length; index++) {
      const cell = queue[index]!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const next = { x: cell.x + dx, y: cell.y + dy };
        const key = `${next.x},${next.y}`;
        const tile = tiles.get(key);
        const here = tiles.get(`${cell.x},${cell.y}`)!;
        if (seen.has(key) || !tile || Math.abs(tile.elevation - here.elevation) > (map.maxStep ?? 1)) continue;
        seen.add(key);
        queue.push(next);
      }
    }
    expect(seen.size, `${map.id}: connected`).toBe(openTiles.length);
  }
});

test('Phandalin town combatants start on open street panels and every enemy is reachable', () => {
  const entries = JSON.parse(readFileSync('data/encounters/c2-campaign.json', 'utf8')) as {
    id: string;
    combatants: { id: string; side: string; cell: { x: number; y: number }; elevation: number }[];
  }[];
  for (const encounterId of townEncounters) {
    const encounter = entries.find((entry) => entry.id === encounterId)!;
    const terrain = storyBattleSetups[encounterId]!.setup.terrain;
    const open = new Map(terrain.tiles.filter((tile) => !tile.blocked)
      .map((tile) => [`${tile.cell.x},${tile.cell.y}`, tile]));
    const occupied = new Set<string>();
    for (const unit of encounter.combatants) {
      const key = `${unit.cell.x},${unit.cell.y}`;
      const tile = open.get(key);
      expect(tile, `${encounterId}:${unit.id} ${key}`).toBeDefined();
      expect(occupied.has(key), `${encounterId}:${unit.id} ${key}`).toBe(false);
      expect(unit.elevation, `${encounterId}:${unit.id}`).toBe(0);
      expect(tile!.elevation, `${encounterId}:${unit.id}`).toBe(0);
      occupied.add(key);
    }
    const start = encounter.combatants.find((unit) => unit.side === 'ally')!.cell;
    const board = { ...terrain, units: [{ id: 'probe', cell: start, maxStep: 1 }] };
    const visited = new Set([`${start.x},${start.y}`]);
    const queue = [start];
    for (let index = 0; index < queue.length; index++) {
      const cell = queue[index]!;
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
        const next = { x: cell.x + dx, y: cell.y + dy };
        const key = `${next.x},${next.y}`;
        if (!open.has(key) || visited.has(key)) continue;
        if (!canTraverseStep(board, 'probe', cell, next)) continue;
        visited.add(key);
        queue.push(next);
      }
    }
    for (const enemy of encounter.combatants.filter((unit) => unit.side === 'enemy')) {
      expect(visited.has(`${enemy.cell.x},${enemy.cell.y}`), `${encounterId}:${enemy.id}`).toBe(true);
    }
  }
});
