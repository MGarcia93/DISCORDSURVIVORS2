import type { ActorBinding } from '../../src/integration/campaignBattle.js';
import { cinematicSheet, expressionFrame } from '../cinematicPortraits.js';
import type { CinematicCharacter } from '../cinematicPortraits.js';

/** The first four are the default squad. Biographies adapt the original game's character dossiers. */
export const SQUAD_HEROES: readonly (SquadHeroEntry & { readonly description: string })[] = Object.freeze([
  { id: 'papafrita', name: 'Maximliano, Quebrantahuesos',
    description: 'Papafrita puede convertir una pregunta sobre cómo armar un personaje en un monólogo de veinte minutos. Es fanático de Monster Hunter y, como buen completista, compra juegos que ya terminó para volver a jugarlos en otra plataforma.' },
  { id: 'negro', name: 'Broferatus',
    description: 'Maxi Negro prefiere sentarse a ver anime antes que levantarse para hacer cualquier otra cosa. Sus amigos se burlan de eso, pero cuando aparecen los monstruos, suele ser el más difícil de derribar.' },
  { id: 'papasito', name: 'Rowan',
    description: 'Papasito es el amigo paraguayo al que siempre le preguntan cómo va la obra, aunque nunca fue albañil. Desde que lo estafaron con una seña, una llamada de un número desconocido basta para que salga corriendo.' },
  { id: 'johnny', name: 'Johnny',
    description: 'Johnny es un metalero de mecha corta con miles de horas en Project Zomboid. Lee guías mientras los demás todavía están aprendiendo los controles. Siempre jura que no va a volver a jugar League of Legends, pero termina proponiendo otra partida.' },
  { id: 'solago', name: 'Solago',
    description: 'Solago puede enfrentarse a una horda sin pestañear, pero antes de tocar la PC o la Xbox tiene que terminar las tareas de la casa. Cuando la cosa se pone fea de verdad, aparece La Patrona con sus tijeras.' },
  { id: 'warrior', name: 'Warrior',
    description: 'Al chamán de Jujuy casi siempre se lo ve entre nubes de humo o con un puñado de hongos. Cuando hay problemas, Warrior tiene un talento especial para desaparecer sin dejar rastro.' },
  { id: 'maxi', name: '7R41D0R',
    description: 'Maxi Blanco programó el primer juego porque sus amigos no se ponían de acuerdo sobre qué jugar. Aquella vez estuvo detrás de escena; esta vez forma parte del grupo.' },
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
