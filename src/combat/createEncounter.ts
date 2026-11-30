import type { Content, Result } from '../content/types.js';

export interface Combatant {
  readonly id: string;
  readonly actorId: string;
  readonly side: 'ally' | 'enemy';
  position: number;
  hp: number;
  maxHp: number;
  speed: number;
  abilityIds: string[];
  status: 'alive' | 'downed' | 'dead';
}

export interface EncounterState {
  readonly encounterId: string;
  combatants: Combatant[];
}

/** Construct a fresh encounter from definitions returned by loadContent, never from a save. */
export function createEncounter(content: Content, encounterId: string): Result<EncounterState> {
  if (content.schemaVersion === 2) {
    return { ok: false, error: { code: 'invalid-content', path: 'schemaVersion',
      message: 'Tactical content requires a tactical encounter runtime; legacy slots cannot apply its spatial rules' } };
  }
  const encounter = content.encounters.find((entry) => entry.id === encounterId);
  if (!encounter) {
    return { ok: false, error: { code: 'unknown-encounter', path: 'encounterId', message: `Unknown encounter: ${encounterId}` } };
  }
  const combatants: Combatant[] = [];
  for (const entry of encounter.combatants) {
    const actor = content.actors.find((definition) => definition.id === entry.actorId);
    if (!actor) {
      return { ok: false, error: { code: 'invalid-content', path: 'actorId', message: `Unknown actor: ${entry.actorId}` } };
    }
    combatants.push({
      ...entry,
      hp: actor.maxHp,
      maxHp: actor.maxHp,
      speed: actor.speed,
      abilityIds: [...actor.abilityIds],
      status: 'alive',
    });
  }
  return { ok: true, value: { encounterId, combatants } };
}
