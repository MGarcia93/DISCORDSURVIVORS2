import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { storyBattleSetups, storyBattleContent } from '../web/app/storyBattles.js';
import { loadContent } from '../src/content/loadContent.js';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';
import { canTraverseStep } from '../src/combat/board.js';

const loaded = loadContent(JSON.stringify(storyBattleContent), catalogIds(audioCatalog));
if (!loaded.ok) throw new Error(loaded.error.message);
const encounters = loaded.value.encounters;
const chapter1 = encounters.filter((encounter) => encounter.id.startsWith('c1-') && encounter.id !== 'c1-s1-ambush');

test('the approved first battlefield stays byte-identical and keeps its deployment and chest', () => {
  const bytes = readFileSync('data/maps/c1/road-ambush.json');
  expect(createHash('sha256').update(bytes).digest('hex'))
    .toBe('436ab5102d4995eeb5c98a03230dc37fef6d7da36dbdaeb1b3135af22d5c3518');
  const tactical = storyBattleSetups['c1-s1-ambush']!;
  expect([tactical.setup.terrain.width, tactical.setup.terrain.height]).toEqual([12, 10]);
  expect(tactical.setup.searches?.[0]?.cell).toEqual({ x: 5, y: 4 });
  expect(encounters.find((encounter) => encounter.id === 'c1-s1-ambush')!.combatants.map((unit) => unit.cell))
    .toEqual([{ x: 4, y: 8 }, { x: 5, y: 8 }, { x: 4, y: 9 }, { x: 5, y: 9 }, { x: 2, y: 2 }, { x: 8, y: 2 }]);
});

test('chapter one landscapes use playable elevation and location-appropriate scenery', () => {
  expect(chapter1).toHaveLength(9);
  for (const encounter of chapter1) {
    const tactical = storyBattleSetups[encounter.id]!;
    expect(tactical.setup.terrain.tiles.some((tile) => tile.elevation > 0), encounter.id).toBe(true);
    expect(tactical.props?.length, encounter.id).toBeGreaterThan(0);
  }
  const mouth = storyBattleSetups['c1-s2-guards']!;
  expect(mouth.appearance?.pack.id).toBe('forest');
  expect(mouth.props?.some((prop) => prop.sprite === 'forest_cave_cave_mouth')).toBe(true);
  expect(storyBattleSetups['c1-s3-sildar-guards']!.setup.terrain)
    .not.toEqual(storyBattleSetups['c1-s3-interior-guards']!.setup.terrain);
});

test('chapter one varies deployment direction without trapping any walkable cell', () => {
  const directions = new Set<string>();
  for (const encounter of chapter1) {
    const tactical = storyBattleSetups[encounter.id]!;
    const terrain = tactical.setup.terrain;
    const centroid = (side: string) => {
      const units = encounter.combatants.filter((unit) => unit.side === side);
      return { x: units.reduce((sum, unit) => sum + unit.cell!.x, 0) / units.length,
        y: units.reduce((sum, unit) => sum + unit.cell!.y, 0) / units.length };
    };
    const ally = centroid('ally'), enemy = centroid('enemy');
    directions.add(`${Math.sign(enemy.x - ally.x)},${Math.sign(enemy.y - ally.y)}`);
    const open = terrain.tiles.filter((tile) => !tile.blocked);
    const first = encounter.combatants.find((unit) => unit.side === 'ally')!.cell!;
    const board = { ...terrain, units: [{ id: 'probe', cell: first, maxStep: 1 }] };
    const visited = new Set([`${first.x},${first.y}`]);
    const queue = [first];
    for (let index = 0; index < queue.length; index++) {
      const cell = queue[index]!;
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        const next = { x: cell.x + dx!, y: cell.y + dy! };
        const key = `${next.x},${next.y}`;
        if (!visited.has(key) && canTraverseStep(board, 'probe', cell, next)) {
          visited.add(key); queue.push(next);
        }
      }
    }
    expect(visited.size, encounter.id).toBe(open.length);
    const occupied = new Set<string>();
    for (const unit of encounter.combatants) {
      const cell = unit.cell!;
      expect(open.some((tile) => tile.cell.x === cell.x && tile.cell.y === cell.y), `${encounter.id}:${unit.id}`).toBe(true);
      const key = `${cell.x},${cell.y}`;
      expect(occupied.has(key)).toBe(false); occupied.add(key);
    }
  }
  // The approved nine screen-space approaches use three world-quadrant pairs;
  // exact projected orientations are checked below rather than counting world-axis signs.
  expect(directions.size).toBeGreaterThanOrEqual(3);
});

const approaches = [
  ['c1-s1-patrol', 'right'], ['c1-s1-reinforcements', 'up'], ['c1-s2-sentinels', 'up-right'],
  ['c1-s2-wolves', 'up-left'], ['c1-s2-patrol', 'left'], ['c1-s2-guards', 'up-right'],
  ['c1-s3-interior-guards', 'up-right'], ['c1-s3-sildar-guards', 'right'], ['c1-s3-klarg', 'up-right'],
] as const;
for (const [id, direction] of approaches) test(`${id} follows its brief with clipped ground and a reachable substantial shelf`, () => {
  const tactical = storyBattleSetups[id]!, terrain = tactical.setup.terrain;
  const materials = tactical.appearance!.materials!;
  const absent = materials.filter((m) => m.material === 'void');
  expect(absent.length).toBeGreaterThan(terrain.tiles.length * 0.15);
  expect(materials.filter((m) => m.cell.x === 0 || m.cell.y === 0).some((m) => m.material === 'void')).toBe(true);
  expect(terrain.tiles.filter((t) => !t.blocked && t.elevation >=
    (id === 'c1-s1-patrol' || id === 'c1-s1-reinforcements' || id === 'c1-s2-sentinels' || id === 'c1-s2-wolves' || id === 'c1-s2-patrol' ? 1 : 2)).length).toBeGreaterThanOrEqual(3);
  const encounter = encounters.find((e) => e.id === id)!;
  const center = (side: string) => {
    const units = encounter.combatants.filter((u) => u.side === side);
    return { x: units.reduce((s, u) => s + 64 * (u.cell!.x - u.cell!.y), 0) / units.length,
      y: units.reduce((s, u) => s + 32 * (u.cell!.x + u.cell!.y - (u.elevation ?? 0)), 0) / units.length };
  };
  const a = center('ally'), b = center('enemy'), dx = b.x - a.x, dy = b.y - a.y;
  if (direction.includes('right')) expect(dx).toBeGreaterThan(180);
  if (direction.includes('left')) expect(dx).toBeLessThan(-180);
  if (direction.includes('up')) expect(dy).toBeLessThan(-50);
  if (direction === 'up') expect(Math.abs(dx)).toBeLessThan(100);
  if (direction === 'left' || direction === 'right') expect(Math.abs(dy)).toBeLessThan(100);
  for (const m of absent) expect(terrain.tiles.find(t => t.cell.x === m.cell.x && t.cell.y === m.cell.y)?.blocked).toBe(true);
});
