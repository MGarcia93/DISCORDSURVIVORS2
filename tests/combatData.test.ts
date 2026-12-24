import { expect, test } from 'vitest';
import abilitiesFile from '../data/combat/abilities.json' with { type: 'json' };
import heroesFile from '../data/combat/heroes.json' with { type: 'json' };
import enemiesFile from '../data/combat/enemies.json' with { type: 'json' };
import { resolveSprite } from '../web/tactical/spriteRegistry.js';
import type { HeroRecord } from '../src/content/combatFiles.js';

const abilities = abilitiesFile.abilities as readonly Record<string, any>[];
const heroes = heroesFile.heroes as readonly HeroRecord[];
const enemies = enemiesFile.enemies as readonly Record<string, any>[];
const abilityIds = new Set(abilities.map((ability) => ability.id as string));

test('authored combat data keeps unique ids and valid cross references', () => {
  expect(new Set(abilities.map((ability) => ability.id)).size).toBe(abilities.length);
  expect(new Set(heroes.map((hero) => hero.id)).size).toBe(heroes.length);
  expect(new Set(enemies.map((enemy) => enemy.id)).size).toBe(enemies.length);
  for (const hero of heroes) {
    for (const [level, ids] of Object.entries(hero.abilitiesByLevel)) {
      expect(['1', '2', '3', '4', '5']).toContain(level);
      for (const id of ids) expect(abilityIds.has(id), `${hero.id} L${level} ${id}`).toBe(true);
    }
  }
  for (const enemy of enemies) {
    for (const id of enemy.abilityIds) expect(abilityIds.has(id), `${enemy.id} ${id}`).toBe(true);
    for (const rule of enemy.ai ?? []) expect(enemy.abilityIds).toContain(rule.abilityId);
  }
});

test('every hero has finite numbers, one free attack and reachable stats', () => {
  expect(heroes).toHaveLength(7);
  for (const hero of heroes) {
    expect(Number.isSafeInteger(hero.maxHp) && hero.maxHp > 0, hero.id).toBe(true);
    expect(Number.isSafeInteger(hero.speed) && hero.speed > 0, hero.id).toBe(true);
    expect(Number.isSafeInteger(hero.attackBonus), hero.id).toBe(true);
    expect(Number.isSafeInteger(hero.defense) && hero.defense >= 0, hero.id).toBe(true);
    expect(hero.movement.allowance).toBeGreaterThan(0);
    const freeAttack = Object.values(hero.abilitiesByLevel).flat().find((id) => {
      const ability = abilities.find((entry) => entry.id === id)!;
      return ability.uses === undefined && ability.effects.some((effect: { type: string }) => effect.type === 'damage');
    });
    expect(freeAttack, `${hero.id} needs a free attack`).toBeDefined();
  }
});

test('every hero ability declares a description for the HUD', () => {
  const heroAbilityIds = new Set(heroes.flatMap((hero) => Object.values(hero.abilitiesByLevel).flat()));
  for (const id of heroAbilityIds) {
    const ability = abilities.find((entry) => entry.id === id)!;
    expect(typeof ability.description, id).toBe('string');
    expect(String(ability.description).trim().length, id).toBeGreaterThan(0);
  }
});

test('ability targets, uses and sprite references stay coherent', () => {
  for (const ability of abilities) {
    const effects = ability.effects as readonly { type: string }[];
    if (effects.some((effect) => effect.type === 'heal')) expect(ability.target, ability.id).toBe('ally');
    if (effects.some((effect) => effect.type === 'damage')) expect(ability.target, ability.id).toBe('enemy');
    if (ability.uses !== undefined) expect(ability.uses).toBeGreaterThan(0);
    expect(ability.tactical, `${ability.id} needs tactical metadata`).toBeTruthy();
    if (ability.sprite) expect(resolveSprite(ability.sprite.sheet), `${ability.id} sprite`).not.toBeNull();
  }
  for (const actor of [...heroes, ...enemies]) {
    const sprite = (actor as { sprite?: { sheet: string } }).sprite;
    if (sprite) expect(resolveSprite(sprite.sheet), `${actor.id} sprite`).not.toBeNull();
  }
});

test('every enemy beyond the legacy goblins uses its own delivered front sheet', () => {
  const legacyGoblins: Readonly<Record<string, string>> = {
    goblin: 'enemies/goblin-guerrero',
    'goblin-guard': 'enemies/goblin-guardia',
  };
  for (const enemy of enemies) {
    const id = enemy.id as string;
    const sheet = enemy.sprite?.sheet as string | undefined;
    const legacy = legacyGoblins[id];
    if (legacy) {
      expect(sheet, id).toBe(legacy);
      continue;
    }
    expect(sheet, id).toBe(`enemies/${id}`);
    const resolved = resolveSprite(sheet!);
    expect(resolved, `${id} sheet ${sheet}`).not.toBeNull();
    expect(resolved!.map.anchorPixels).toEqual({ x: 128, y: 204 });
    for (const row of ['idle', 'walk', 'dash', 'attack', 'hurt', 'death']) {
      expect(resolved!.map.animations[row], `${id} ${row}`).toBeDefined();
    }
  }
  expect(resolveSprite('enemies/goblin-archer')?.map.animations.ranged, 'goblin-archer ranged').toBeDefined();
  const venomfang = resolveSprite('enemies/venomfang')?.map.animations;
  expect(venomfang?.cast, 'venomfang cast').toBeDefined();
  expect(venomfang?.ranged, 'venomfang ranged').toBeUndefined();
});
