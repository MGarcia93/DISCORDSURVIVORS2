/**
 * Character progression: XP thresholds, authored learning tables and learned-ability projection.
 * Live progress belongs to the save; combat content stays untouched except for the learned filter.
 */
import type { HeroRecord } from '../content/combatFiles.js';
import type { Content } from '../content/types.js';
import type { ActorBinding } from '../integration/campaignBattle.js';
import definition from '../../data/progression/progression.json' with { type: 'json' };
import rewards from '../../data/progression/rewards.json' with { type: 'json' };

export interface CharacterProgress {
  readonly actorDefinitionId: string;
  readonly xp: number;
  readonly level: number;
  readonly learnedAbilityIds: readonly string[];
}
export interface ProgressionState {
  readonly characters: readonly CharacterProgress[];
  readonly awardedSteps: readonly string[];
}
export interface LevelUp {
  readonly actorDefinitionId: string;
  readonly from: number;
  readonly to: number;
  readonly abilities: readonly string[];
}
export interface ProgressionReward {
  readonly state: ProgressionState;
  readonly levelUps: readonly LevelUp[];
  readonly xp: number;
  readonly awarded: boolean;
}
export interface ProgressionHeroSource {
  readonly source: string;
  readonly line: string;
}
export interface ProgressionDefinition {
  readonly levels: readonly number[];
  readonly heroes: Readonly<Record<string, ProgressionHeroSource>>;
}

const data = definition as ProgressionDefinition;
const rewardsData = rewards as { readonly encounters: Readonly<Record<string, number>> };

if (!Array.isArray(data.levels) || data.levels.length === 0 || data.levels[0] !== 0
  || data.levels.some((level, index) => !Number.isSafeInteger(level) || (index > 0 && level <= data.levels[index - 1]!))) {
  throw new Error('Invalid progression levels');
}
export const LEVEL_THRESHOLDS: readonly number[] = Object.freeze([...data.levels]);
export const LEVEL_CAP = LEVEL_THRESHOLDS.length;
export const HERO_SOURCES = data.heroes;

export function levelForXp(xp: number): number {
  if (!Number.isSafeInteger(xp) || xp < 0) throw new Error('Expected non-negative integer XP');
  let level = 1;
  for (let index = 1; index < LEVEL_THRESHOLDS.length; index += 1) {
    if (xp >= LEVEL_THRESHOLDS[index]!) level = index + 1;
  }
  return Math.min(level, LEVEL_CAP);
}

export function learnedAt(hero: HeroRecord, level: number): readonly string[] {
  if (!Number.isSafeInteger(level) || level < 1 || level > LEVEL_CAP) throw new Error('Invalid character level');
  const learned: string[] = [];
  for (let current = 1; current <= level; current += 1) {
    const ids = hero.abilitiesByLevel[String(current) as keyof HeroRecord['abilitiesByLevel']] ?? [];
    for (const id of ids) if (!learned.includes(id)) learned.push(id);
  }
  return learned;
}

function heroOf(heroes: readonly HeroRecord[], actorDefinitionId: string): HeroRecord {
  const hero = heroes.find((entry) => entry.id === actorDefinitionId);
  if (!hero) throw new Error(`Unknown progression hero: ${actorDefinitionId}`);
  return hero;
}

export function initialCharacter(actorDefinitionId: string, heroes: readonly HeroRecord[]): CharacterProgress {
  return { actorDefinitionId, xp: 0, level: 1, learnedAbilityIds: learnedAt(heroOf(heroes, actorDefinitionId), 1) };
}

export function initialProgression(party: readonly ActorBinding[], heroes: readonly HeroRecord[]): ProgressionState {
  if (party.length === 0) throw new Error('Progression requires at least one party member');
  return {
    characters: party.map((binding) => initialCharacter(binding.actorDefinitionId, heroes)),
    awardedSteps: [],
  };
}

/** Revalidates persisted progress and adds any new party members at level one. */
export function normalizeProgression(
  state: ProgressionState, party: readonly ActorBinding[], heroes: readonly HeroRecord[],
): ProgressionState {
  const characters = new Map<string, CharacterProgress>();
  for (const character of state.characters) {
    const hero = heroOf(heroes, character.actorDefinitionId);
    const level = levelForXp(character.xp);
    const expected = learnedAt(hero, level);
    if (level !== character.level) throw new Error(`Saved level does not match XP for ${character.actorDefinitionId}`);
    if (expected.length !== character.learnedAbilityIds.length
      || expected.some((id) => !character.learnedAbilityIds.includes(id))) {
      throw new Error(`Saved learned abilities do not match level for ${character.actorDefinitionId}`);
    }
    characters.set(character.actorDefinitionId, character);
  }
  for (const binding of party) {
    if (!characters.has(binding.actorDefinitionId)) {
      characters.set(binding.actorDefinitionId, initialCharacter(binding.actorDefinitionId, heroes));
    }
  }
  if (characters.size === 0) throw new Error('Progression state is empty');
  return { characters: [...characters.values()], awardedSteps: [...new Set(state.awardedSteps)] };
}

/** Applies one encounter reward once; level-ups unlock every crossed level's authored abilities. */
export function awardEncounter(
  state: ProgressionState,
  input: { readonly stepId: string; readonly party: readonly ActorBinding[];
    readonly xp: number; readonly heroes: readonly HeroRecord[] },
): ProgressionReward {
  if (!input.stepId.trim()) throw new Error('Expected a step ID');
  if (!Number.isSafeInteger(input.xp) || input.xp < 0) throw new Error('Expected non-negative integer XP');
  if (input.party.length === 0) throw new Error('A reward requires at least one party member');
  if (state.awardedSteps.includes(input.stepId)) {
    return { state, levelUps: [], xp: 0, awarded: false };
  }
  const characters = new Map(state.characters.map((character) => [character.actorDefinitionId, character]));
  const levelUps: LevelUp[] = [];
  for (const binding of input.party) {
    const hero = heroOf(input.heroes, binding.actorDefinitionId);
    const current = characters.get(binding.actorDefinitionId) ?? initialCharacter(binding.actorDefinitionId, input.heroes);
    const xp = current.xp + input.xp;
    const level = levelForXp(xp);
    const learnedAbilityIds = level > current.level ? learnedAt(hero, level) : current.learnedAbilityIds;
    if (level > current.level) {
      levelUps.push({ actorDefinitionId: binding.actorDefinitionId, from: current.level, to: level,
        abilities: learnedAbilityIds.filter((id) => !current.learnedAbilityIds.includes(id)) });
    }
    characters.set(binding.actorDefinitionId, { actorDefinitionId: binding.actorDefinitionId, xp, level, learnedAbilityIds });
  }
  return {
    state: { characters: [...characters.values()], awardedSteps: [...state.awardedSteps, input.stepId] },
    levelUps, xp: input.xp, awarded: true,
  };
}

/** Same content with each known character limited to the abilities unlocked at its level. */
export function progressionContent(base: Content, state: ProgressionState): Content {
  const learnedByActor = new Map(state.characters.map((character) =>
    [character.actorDefinitionId, new Set(character.learnedAbilityIds)] as const));
  return {
    ...base,
    actors: base.actors.map((actor) => {
      const learned = learnedByActor.get(actor.id);
      if (!learned) return actor;
      return { ...actor, abilityIds: actor.abilityIds.filter((id) => learned.has(id)) };
    }),
  };
}

export function encounterXp(encounterId: string): number {
  const xp = rewardsData.encounters[encounterId];
  return Number.isSafeInteger(xp) && xp !== undefined && xp > 0 ? xp : 0;
}
