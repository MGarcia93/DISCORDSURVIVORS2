import type { ActorBinding } from '../../src/integration/campaignBattle.js';
import { cinematicSheet, expressionFrame } from '../cinematicPortraits.js';
import type { CinematicCharacter } from '../cinematicPortraits.js';

/** Roster order shown in the squad screen; the first four are the authored default squad. */
export const SQUAD_HEROES: readonly { readonly id: string; readonly name: string }[] = Object.freeze([
  { id: 'papafrita', name: 'Maximliano, Quebrantahuesos' },
  { id: 'negro', name: 'Broferatus' },
  { id: 'papasito', name: 'Rowan' },
  { id: 'johnny', name: 'Johnny' },
  { id: 'solago', name: 'Solago' },
  { id: 'warrior', name: 'Warrior' },
  { id: 'maxi', name: '7R41D0R' },
]);

export const SQUAD_LIMIT = 4;

const PORTRAITS: Readonly<Record<string, CinematicCharacter>> = {
  negro: 'negro', jhony: 'jhony', johnny: 'jhony', papasito: 'papasito', papafrita: 'papafrita',
  solago: 'solago', warrior: 'warrior', maxi: 'maxi_blanco',
};

export interface SquadRosterEntry extends SquadHeroEntry {
  readonly portrait: string;
  readonly column: number;
  readonly row: number;
}

export interface SquadHeroEntry {
  readonly id: string;
  readonly name: string;
}

/** Illustrated faces come from the shared cinematic sheets at the neutral frame. */
export function squadRoster(): readonly SquadRosterEntry[] {
  const neutral = expressionFrame('neutral');
  return SQUAD_HEROES.flatMap((hero) => {
    const character = PORTRAITS[hero.id];
    if (!character) return [];
    return [{ ...hero, portrait: cinematicSheet(character), column: neutral.column, row: neutral.row }];
  });
}

/** Portrait lookup for any ally definition, including bench members on saved cards. */
export function squadPortraitFor(actorDefinitionId: string): { readonly portrait: string; readonly column: number; readonly row: number } | null {
  const character = PORTRAITS[actorDefinitionId];
  if (!character) return null;
  const neutral = expressionFrame('neutral');
  return { portrait: cinematicSheet(character), column: neutral.column, row: neutral.row };
}

/** Stable combat bindings: ally slots are positional and the squad order defines them. */
export function squadBindings(heroIds: readonly string[]): readonly ActorBinding[] {
  return heroIds.map((actorDefinitionId, index) => ({
    actorInstanceId: `ally-${index + 1}`,
    actorDefinitionId,
    sheetId: `sheet-${index + 1}`,
    memberId: `member-${index + 1}`,
  }));
}

export const DEFAULT_SQUAD: readonly string[] = Object.freeze(['papafrita', 'negro', 'papasito', 'johnny']);
