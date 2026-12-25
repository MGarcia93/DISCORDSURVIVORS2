import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { loadBattleMap } from '../src/content/battleMap.js';
import { canTraverseStep } from '../src/combat/board.js';
import { storyBattleSetups } from '../web/app/storyBattles.js';

const c3Maps = [
  'north-road', 'stream-camp', 'stone-bridge', 'hill-watch', 'castle-entry', 'castle-services',
  'north-wing', 'grol-room', 'thundertree-edge', 'thundertree-crossing', 'reidoth-house',
  'venomfang-tower', 'wyvern-road', 'hidden-rock-camp', 'brughor-chamber', 'mercenary-road',
] as const;
const c4Maps = [
  'extraction-galleries', 'collapsed-entrance', 'forgotten-guardroom', 'south-barracks',
  'north-barracks', 'ancient-smelter', 'star-cavern', 'spell-forge-workshop', 'nezznar-room',
] as const;
const c3Encounters = [
  'c3-s1-road', 'c3-s1-camp', 'c3-s1-negotiated', 'c3-s1-alert', 'c3-s2-gate', 'c3-s2-patrol',
  'c3-s2-hall', 'c3-s2-grol', 'c3-s2-gundren', 'c3-s2-no-alarm', 'c3-s3a-village', 'c3-s3a-ruins',
  'c3-s3a-cultists', 'c3-s3a-venomfang', 'c3-s3b-raiders', 'c3-s3b-camp', 'c3-s3b-brughor-gog',
  'c3-s4-mercenaries', 'c3-s1-explorers', 'c3-s2-entry', 'c3-s3a-spiders',
] as const;
const c4Encounters = [
  'c4-s1-galleries', 'c4-s1-entrance', 'c4-s1-guardians', 'c4-s2-south', 'c4-s2-north',
  'c4-s2-forge', 'c4-s2-mormesk', 'c4-s2-spectator', 'c4-s3-nezznar',
] as const;

test('all eighteen chapter-three and nine chapter-four encounters use their Canteros image maps and assets', () => {
  const setupIds = new Set(Object.keys(storyBattleSetups));
  for (const id of [...c3Encounters, ...c4Encounters]) {
    expect(setupIds.has(id), id).toBe(true);
    expect(storyBattleSetups[id]!.appearance?.imageMap, id).toBeDefined();
  }
  for (const [chapter, files, encounters] of [
    ['c3', c3Maps, c3Encounters],
    ['c4', c4Maps, c4Encounters],
  ] as const) {
    for (const file of files) {
      const source = JSON.parse(readFileSync(`data/maps/${chapter}/${file}.json`, 'utf8'));
      const map = loadBattleMap(source);
      expect(map.imageMap, map.id).toBeDefined();
      expect(existsSync(`web/assets/image-maps/${map.imageMap!.image}`), map.id).toBe(true);
      expect(map.maxStep, map.id).toBe(1);
      expect(map.imageMap!.diamond).toEqual({ width: 16, height: 8 });
      expect(map.terrain.tiles.some((tile) => !tile.blocked), map.id).toBe(true);
    }
    const entries = JSON.parse(readFileSync(`data/encounters/${chapter}-campaign.json`, 'utf8'));
    expect(entries.map((entry: { id: string }) => entry.id)).toEqual([...encounters]);
  }
});

test('shared c3.castle-entry and c3.grol-room maps keep identical geometry across their paired encounters', () => {
  const terrainOf = (id: string) => storyBattleSetups[id]!.setup.terrain;
  const imageOf = (id: string) => storyBattleSetups[id]!.appearance?.imageMap?.image;
  expect(terrainOf('c3-s2-gate')).toEqual(terrainOf('c3-s2-no-alarm'));
  expect(imageOf('c3-s2-gate')).toBe(imageOf('c3-s2-no-alarm'));
  expect(terrainOf('c3-s2-grol')).toEqual(terrainOf('c3-s2-gundren'));
  expect(imageOf('c3-s2-grol')).toBe(imageOf('c3-s2-gundren'));
  expect(imageOf('c3-s2-gate')).toMatch(/M28-castle-entry/);
  expect(imageOf('c3-s2-grol')).toMatch(/M31-grol-room/);
});

test('every chapter-three and chapter-four battle starts on legal unique panels and every enemy is reachable', () => {
  const allEncounters = [...c3Encounters, ...c4Encounters];
  const entries = ['c3-campaign.json', 'c4-campaign.json']
    .flatMap((file) => JSON.parse(readFileSync(`data/encounters/${file}`, 'utf8')));
  for (const encounterId of allEncounters) {
    const encounter = entries.find((entry: { id: string }) => entry.id === encounterId)!;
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
    const start = encounter.combatants.find((unit: { side: string }) => unit.side === 'ally')!.cell;
    const board = { ...tactical.setup.terrain, units: [{ id: 'probe', cell: start,
      maxStep: tactical.setup.maxStep ?? 1 }] };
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
    expect(visited.size, `${encounterId}: connected`).toBe(open.size);
    for (const enemy of encounter.combatants.filter((unit: { side: string }) => unit.side === 'enemy')) {
      expect(visited.has(`${enemy.cell.x},${enemy.cell.y}`), `${encounterId}:${enemy.id}`).toBe(true);
    }
  }
});
