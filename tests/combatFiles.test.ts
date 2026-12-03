import { expect, test } from 'vitest';
import abilities from '../data/combat/abilities.json' with { type: 'json' };
import heroes from '../data/combat/heroes.json' with { type: 'json' };
import enemies from '../data/combat/enemies.json' with { type: 'json' };
import { combatFileProblems, heroAbilityIds, mergeCombatContent } from '../src/content/combatFiles.js';
import type { CombatFiles, HeroRecord } from '../src/content/combatFiles.js';
import { loadContent } from '../src/content/loadContent.js';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';

const files = { abilities, heroes, enemies } as unknown as CombatFiles;

test('the authored combat files have no structural problems', () => {
  expect(combatFileProblems(files)).toEqual([]);
  expect(files.abilities.abilities.length).toBe(82);
  expect(files.heroes.heroes.length).toBe(7);
  expect(files.enemies.enemies.length).toBe(41);
});

test('hero unlock levels flatten into one ability list in level order', () => {
  const hero = files.heroes.heroes[0] as HeroRecord;
  const ids = heroAbilityIds(hero);
  expect(ids[0]).toBe(hero.abilitiesByLevel['1']![0]);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(files.abilities.abilities.some((ability) => ability.id === id)).toBe(true);
});

test('merged files validate as engine content', () => {
  const [hero] = files.heroes.heroes;
  const [enemy] = files.enemies.enemies;
  const encounters = [{ id: 'probe', combatants: [
    { id: 'hero-1', actorId: hero!.id, side: 'ally' as const, position: 0, cell: { x: 0, y: 1 }, elevation: 0 },
    { id: 'enemy-1', actorId: enemy!.id, side: 'enemy' as const, position: 0, cell: { x: 2, y: 1 }, elevation: 0 },
  ] }];
  const merged = mergeCombatContent(files, encounters);
  const loaded = loadContent(JSON.stringify(merged), catalogIds(audioCatalog));
  expect(loaded.ok).toBe(true);
  if (!loaded.ok) return;
  expect(loaded.value.actors).toHaveLength(48);
  expect(loaded.value.actors.find((actor) => actor.id === 'goblin')).toMatchObject({ maxHp: 12, speed: 10, defense: 11 });
});

test('unknown abilities and levels are reported', () => {
  const broken = JSON.parse(JSON.stringify(files)) as CombatFiles;
  (broken.heroes.heroes[0] as unknown as Record<string, unknown>).abilitiesByLevel = { '1': ['missing'], '9': [] };
  const problems = combatFileProblems(broken);
  expect(problems.some((problem) => problem.includes('unknown level 9'))).toBe(true);
  expect(problems.some((problem) => problem.includes('unknown ability missing'))).toBe(true);
});
