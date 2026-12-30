import type { ActorBinding } from '../../src/integration/campaignBattle.js';
import { cinematicSheet, expressionFrame } from '../cinematicPortraits.js';
import type { CinematicCharacter } from '../cinematicPortraits.js';

/** The first four are the default squad. Biographies adapt the original game's character dossiers. */
export const SQUAD_HEROES: readonly (SquadHeroEntry & { readonly description: string })[] = Object.freeze([
  { id: 'papafrita', name: 'Maximliano, Quebrantahuesos',
    description: 'Papafrita can turn a question about a build into a twenty-minute monologue. A Monster Hunter fan and relentless completionist, he buys games he has already finished just to play them again on another platform.' },
  { id: 'negro', name: 'Broferatus',
    description: 'Maxi Negro would rather sit down and watch anime than get up for anything. His friends tease him for it, but when monsters show up, he is usually the hardest one to take down.' },
  { id: 'papasito', name: 'Rowan',
    description: 'Papasito is the friend from Paraguay who keeps getting asked how the construction job is going, even though he has never been a bricklayer. After a scam involving a deposit, even a call from an unknown number can send him running.' },
  { id: 'johnny', name: 'Johnny',
    description: 'A metalhead with a short fuse and thousands of hours in Project Zomboid, Johnny reads guides while everyone else is still figuring out the controls. He keeps swearing off League of Legends, then somehow ends up suggesting another match.' },
  { id: 'solago', name: 'Solago',
    description: 'Solago can face a horde without blinking, but the household chores have to be done before he gets near the PC or Xbox. When things get really ugly, La Patrona shows up with her scissors.' },
  { id: 'warrior', name: 'Warrior',
    description: 'The shaman from Jujuy is rarely seen without a cloud of smoke or a handful of mushrooms. When trouble comes, Warrior has a knack for disappearing without a trace.' },
  { id: 'maxi', name: '7R41D0R',
    description: 'Maxi Blanco programmed the first game because his friends could not agree on what to play. Back then he was behind the scenes; this time he is part of the party.' },
]);

export const SQUAD_LIMIT = 4;

const PORTRAITS: Readonly<Record<string, CinematicCharacter>> = {
  negro: 'negro', jhony: 'jhony', johnny: 'jhony', papasito: 'papasito', papafrita: 'papafrita',
  solago: 'solago', warrior: 'warrior', maxi: 'maxi_blanco',
};

export interface SquadRosterEntry extends SquadHeroEntry {
  readonly description?: string;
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
