import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { loadBattleMap } from '../src/content/battleMap.js';
import { canTraverseStep } from '../src/combat/board.js';
import { storyBattleSetups } from '../web/app/storyBattles.js';

const maps = [
  'road-ambush', 'goblin-patrol', 'cragmaw-reinforcements', 'trail-bend', 'root-clearing',
  'wide-path', 'cave-mouth', 'cave-interior', 'sildar-chamber', 'klarg-chamber',
] as const;
const encounters = [
  'c1-s1-ambush', 'c1-s1-patrol', 'c1-s1-reinforcements', 'c1-s2-sentinels', 'c1-s2-wolves',
  'c1-s2-patrol', 'c1-s2-guards', 'c1-s3-interior-guards', 'c1-s3-sildar-guards', 'c1-s3-klarg',
] as const;
const encounterFiles = ['c1-stage1.json', 'c1-stage2.json', 'c1-stage3.json'] as const;

test('all ten chapter-one encounters use their extracted image maps and assets', () => {
  const setupIds = new Set(files());
  for (const id of encounters) expect(setupIds.has(id), id).toBe(true);
  for (const file of maps) {
    const source = JSON.parse(readFileSync(`data/maps/c1/${file}.json`, 'utf8'));
    const map = loadBattleMap(source);
    expect(map.imageMap, map.id).toBeDefined();
    expect(existsSync(`web/assets/image-maps/${map.imageMap!.image}`), map.id).toBe(true);
    expect(map.imageMap!.diamond.width).toBeGreaterThan(0);
    expect(map.imageMap!.diamond.height).toBeGreaterThan(0);
    expect(map.terrain.tiles.some((tile) => !tile.blocked), map.id).toBe(true);
  }
});

test('every real chapter-one battle starts on legal unique panels and every enemy is reachable', () => {
  const entries = encounterFiles.flatMap((file) => JSON.parse(readFileSync(`data/encounters/${file}`, 'utf8')));
  for (const encounterId of encounters) {
    const encounter = entries.find((entry) => entry.id === encounterId)!;
    const tactical = storyBattleSetups[encounterId]!;
    const open = new Map(tactical.setup.terrain.tiles.filter((tile) => !tile.blocked)
      .map((tile) => [`${tile.cell.x},${tile.cell.y}`, tile]));
    const occupied = new Set<string>();
    for (const unit of encounter.combatants) {
      const key = `${unit.cell.x},${unit.cell.y}`;
      expect(open.has(key), `${encounterId}:${unit.id}`).toBe(true);
      expect(occupied.has(key), `${encounterId}:${unit.id}`).toBe(false);
      occupied.add(key);
    }
    const start = encounter.combatants.find((unit) => unit.side === 'ally')!.cell;
    const board = { ...tactical.setup.terrain, units: [{ id: 'probe', cell: start, maxStep: 1 }] };
    const visited = new Set([`${start.x},${start.y}`]);
    const queue = [start];
    for (let index = 0; index < queue.length; index++) {
      const cell = queue[index]!;
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
        const next = { x: cell.x + dx, y: cell.y + dy };
        const key = `${next.x},${next.y}`;
        if (!visited.has(key) && canTraverseStep(board, 'probe', cell, next)) { visited.add(key); queue.push(next); }
      }
    }
    for (const enemy of encounter.combatants.filter((unit) => unit.side === 'enemy')) {
      expect(visited.has(`${enemy.cell.x},${enemy.cell.y}`), `${encounterId}:${enemy.id}`).toBe(true);
    }
  }
});

test('M03 blocks painted foliage and the barrel while keeping climb steps and the crate chest', () => {
  const source = JSON.parse(readFileSync('data/maps/c1/cragmaw-reinforcements.json', 'utf8'));
  const map = loadBattleMap(source);
  const tileAt = (x: number, y: number) => map.terrain.tiles.find((tile) => tile.cell.x === x && tile.cell.y === y)!;
  const paintedObstacles = [
    [5, 4], [6, 4], [5, 5], [6, 5], [3, 5], [4, 5], [3, 6], [3, 7], [4, 7], [4, 8],
    [11, 7],
  ] as const;
  for (const [x, y] of paintedObstacles) expect(tileAt(x, y).blocked, `${x},${y}`).toBe(true);
  for (const [x, y] of [[2, 2], [3, 2], [2, 3], [3, 3]] as const) {
    expect(tileAt(x, y).blocked, `${x},${y}`).toBe(false);
    expect(tileAt(x, y).elevation, `${x},${y}`).toBe(2);
  }
  // Stone step panels bridge height changes; blocking them would cut the climb route.
  for (const [x, y, elevation] of [[6, 2, 1], [9, 4, 0], [9, 5, 0], [2, 6, 0]] as const) {
    expect(tileAt(x, y).blocked, `${x},${y}`).toBe(false);
    expect(tileAt(x, y).elevation, `${x},${y}`).toBe(elevation);
  }
  const climb = [[8, 5], [8, 4], [8, 3], [8, 2], [7, 2], [6, 2], [5, 2]] as const;
  for (let index = 1; index < climb.length; index++) {
    const from = tileAt(...climb[index - 1]!);
    const to = tileAt(...climb[index]!);
    expect(to.blocked, `${climb[index]!.join(',')}`).toBe(false);
    expect(Math.abs(to.elevation - from.elevation), `${climb[index]!.join(',')}`).toBeLessThanOrEqual(map.maxStep ?? 1);
  }
  expect(tileAt(1, 1).blocked).toBe(false);
  expect(map.props[0]).toMatchObject({ cell: { x: 1, y: 1 }, sprite: 'crate_stack_01' });
  expect(source.rows).toHaveLength(15);
  expect(source.rows.every((row: string) => row.length === 13)).toBe(true);
  expect(source.imageMap.origin).toEqual({ x: 148, y: 40 });

  const open = map.terrain.tiles.filter((tile) => !tile.blocked);
  const tiles = new Map(open.map((tile) => [`${tile.cell.x},${tile.cell.y}`, tile]));
  const first = open[0]!.cell;
  const seen = new Set([`${first.x},${first.y}`]);
  const queue = [first];
  for (let index = 0; index < queue.length; index++) {
    const cell = queue[index]!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const next = { x: cell.x + dx, y: cell.y + dy };
      const key = `${next.x},${next.y}`;
      const tile = tiles.get(key);
      if (seen.has(key) || !tile || Math.abs(tile.elevation - tiles.get(`${cell.x},${cell.y}`)!.elevation) > (map.maxStep ?? 1)) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  expect(seen.size).toBe(open.length);
});

function files(): readonly string[] {
  return Object.keys(storyBattleSetups);
}
