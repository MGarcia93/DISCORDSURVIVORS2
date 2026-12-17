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

function files(): readonly string[] {
  return Object.keys(storyBattleSetups);
}
