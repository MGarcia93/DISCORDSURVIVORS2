/**
 * Authored combat files: abilities once, heroes with unlock levels, enemies with AI.
 * They merge into the engine `Content` and go through the existing validator, so the
 * runtime keeps one source of truth.
 */
import type { ActorDefinition, AbilityDefinition, Content, EncounterDefinition } from './types.js';

export type UnlockLevel = '1' | '2' | '3' | '4' | '5';

export interface HeroRecord {
  readonly id: string;
  readonly name: string;
  readonly maxHp: number;
  readonly speed: number;
  readonly attackBonus: number;
  readonly defense: number;
  readonly movement: { readonly allowance: number; readonly maxStep: number };
  readonly sprite?: { readonly sheet: string; readonly states?: readonly string[] };
  readonly abilitiesByLevel: Readonly<Record<UnlockLevel, readonly string[]>>;
}

export interface CombatFiles {
  readonly abilities: { readonly schemaVersion: 1; readonly abilities: readonly AbilityDefinition[] };
  readonly heroes: { readonly schemaVersion: 1; readonly heroes: readonly HeroRecord[] };
  readonly enemies: { readonly schemaVersion: 1; readonly enemies: readonly ActorDefinition[] };
}

/** Flatten a hero's unlock table into the actor ability list, preserving first-seen order. */
export function heroAbilityIds(hero: HeroRecord): readonly string[] {
  const levels = Object.keys(hero.abilitiesByLevel) as UnlockLevel[];
  const ordered = levels.sort((a, b) => Number(a) - Number(b));
  return [...new Set(ordered.flatMap((level) => hero.abilitiesByLevel[level]))];
}

/** Build the raw content object merged from the three files plus the encounters. */
export function mergeCombatContent(files: CombatFiles, encounters: readonly EncounterDefinition[]): unknown {
  const actors: ActorDefinition[] = [
    ...files.heroes.heroes.map((hero) => ({
      id: hero.id, name: hero.name, maxHp: hero.maxHp, speed: hero.speed,
      attackBonus: hero.attackBonus, defense: hero.defense, movement: hero.movement,
      abilityIds: heroAbilityIds(hero),
      ...(hero.sprite ? { sprite: hero.sprite } : {}),
    })),
    ...files.enemies.enemies,
  ];
  const merged: Content = { schemaVersion: 2, abilities: files.abilities.abilities,
    actors, encounters };
  return merged;
}

/** Structural checks the engine validator cannot see: file versions and unlock levels. */
export function combatFileProblems(files: CombatFiles): readonly string[] {
  const problems: string[] = [];
  if (files.abilities.schemaVersion !== 1) problems.push('abilities.schemaVersion must be 1');
  if (files.heroes.schemaVersion !== 1) problems.push('heroes.schemaVersion must be 1');
  if (files.enemies.schemaVersion !== 1) problems.push('enemies.schemaVersion must be 1');
  const known = new Set(files.abilities.abilities.map((ability) => ability.id));
  for (const hero of files.heroes.heroes) {
    for (const [level, ids] of Object.entries(hero.abilitiesByLevel)) {
      if (!['1', '2', '3', '4', '5'].includes(level)) problems.push(`${hero.id}: unknown level ${level}`);
      for (const id of ids) if (!known.has(id)) problems.push(`${hero.id}: unknown ability ${id}`);
    }
  }
  for (const enemy of files.enemies.enemies) {
    for (const id of enemy.abilityIds) if (!known.has(id)) problems.push(`${enemy.id}: unknown ability ${id}`);
  }
  return problems;
}
