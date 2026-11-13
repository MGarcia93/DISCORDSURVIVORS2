import { describe, expect, it } from 'vitest';
import {
  beginCombatTurn, combatAttack, createConditionCombat, createRandomState, endCombatTurn,
  inflictCondition, previewTurns, rescueAlly,
} from '../src/index.js';
import type { ConditionCombat, ConditionResult, EncounterState } from '../src/index.js';

function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function encounter(): EncounterState {
  return { encounterId: 'rescue-test', combatants: [
    { id: 'a', actorId: 'hero', side: 'ally', position: 0, hp: 20, maxHp: 20, speed: 20, abilityIds: [], status: 'alive' },
    { id: 'b', actorId: 'hero', side: 'ally', position: 1, hp: 20, maxHp: 20, speed: 10, abilityIds: [], status: 'alive' },
    { id: 'c', actorId: 'hero', side: 'ally', position: 2, hp: 3, maxHp: 3, speed: 10, abilityIds: [], status: 'alive' },
    { id: 'e', actorId: 'enemy', side: 'enemy', position: 0, hp: 40, maxHp: 40, speed: 1, abilityIds: [], status: 'alive' },
  ] };
}
function start(): ConditionCombat {
  return value(beginCombatTurn(value(createConditionCombat(encounter(), value(createRandomState(42))))));
}
function downed(state: ConditionCombat, id: string): ConditionCombat {
  return {
    ...state,
    encounter: {
      ...state.encounter,
      combatants: state.encounter.combatants.map((actor) => actor.id === id ? { ...actor, hp: 0, status: 'downed' as const } : actor),
    },
    timeline: { ...state.timeline, actors: state.timeline.actors.filter((entry) => entry.id !== id) },
  };
}
const attack = { attackBonus: 3, defense: 12, baseDamage: 1 };
function advanceUntil(state: ConditionCombat, actorId: string): ConditionCombat {
  let current = state;
  for (let index = 0; index < 30; index++) {
    current = value(endCombatTurn(current));
    current = value(beginCombatTurn(current));
    if (current.turn?.actorId === actorId) return current;
  }
  throw new Error(`Actor ${actorId} never acted`);
}

describe('rescue action', () => {
  it('revives a downed ally with a quarter of max HP and spends the turn', () => {
    const state = downed(start(), 'b');
    const rescued = value(rescueAlly(state, 'b'));
    const target = rescued.encounter.combatants.find((actor) => actor.id === 'b');
    expect(target).toMatchObject({ hp: 5, status: 'alive' });
    expect(rescued.turn).toEqual({ actorId: 'a', acted: true });
    expect(rescued.rescuedBy).toEqual(['a']);
    expect(state.encounter.combatants[1]?.status).toBe('downed');
  });

  it('rounds the quarter down but never revives with zero HP', () => {
    const state = downed(start(), 'c');
    expect(value(rescueAlly(state, 'c')).encounter.combatants[2]?.hp).toBe(1);
  });

  it('returns the ally to the timeline at zero readiness, waiting a full cycle', () => {
    const state = downed(start(), 'b');
    const rescued = value(rescueAlly(state, 'b'));
    expect(rescued.timeline.actors.find((entry) => entry.id === 'b')).toEqual({ id: 'b', speed: 10, readiness: 0 });
    const order = value(previewTurns(rescued.timeline)).map((turn) => turn.actorId);
    expect(order[0]).toBe('a');
    expect(order.indexOf('b')).toBeGreaterThan(0);
  });

  it('lets the rescued ally act again on a later turn', () => {
    let state = value(rescueAlly(downed(start(), 'b'), 'b'));
    state = value(endCombatTurn(state));
    for (let index = 0; index < 4; index++) {
      state = value(beginCombatTurn(state));
      if (state.turn?.actorId === 'b') break;
      state = value(endCombatTurn(state));
    }
    expect(state.turn?.actorId).toBe('b');
    expect(value(combatAttack(state, 'e', attack)).attack.hit).toBe(true);
  });

  it('allows one rescue per character but lets another character rescue later', () => {
    let state = value(rescueAlly(downed(downed(start(), 'b'), 'c'), 'b'));
    state = advanceUntil(state, 'a');
    expect(rescueAlly(state, 'c')).toMatchObject({ ok: false, error: { code: 'rescue-exhausted' } });
    state = advanceUntil(state, 'b');
    const rescued = value(rescueAlly(state, 'c'));
    expect(rescued.rescuedBy).toEqual(['a', 'b']);
    expect(rescued.encounter.combatants[2]).toMatchObject({ hp: 1, status: 'alive' });
  });

  it('refuses dead allies, living allies, enemies and unknown IDs without mutating state', () => {
    const state = downed(start(), 'b');
    const died = { ...state, encounter: { ...state.encounter, combatants: state.encounter.combatants.map((actor) => actor.id === 'c' ? { ...actor, hp: 0, status: 'dead' as const } : actor) } };
    const snapshot = JSON.stringify(state);
    expect(rescueAlly(died, 'c')).toMatchObject({ ok: false, error: { code: 'invalid-target' } });
    expect(rescueAlly(state, 'a')).toMatchObject({ ok: false, error: { code: 'invalid-target' } });
    expect(rescueAlly(state, 'e')).toMatchObject({ ok: false, error: { code: 'invalid-target' } });
    expect(rescueAlly(state, 'missing')).toMatchObject({ ok: false, error: { code: 'unknown-combatant' } });
    expect(JSON.stringify(state)).toBe(snapshot);
    expect(state.rescuedBy).toEqual([]);
  });

  it('refuses a blocked, already used or absent turn without consuming the rescue', () => {
    const state = downed(start(), 'b');
    expect(rescueAlly({ ...state, turn: null }, 'b')).toMatchObject({ ok: false, error: { code: 'invalid-turn' } });
    expect(rescueAlly({ ...state, turn: { actorId: 'a', acted: true } }, 'b')).toMatchObject({
      ok: false, error: { code: 'invalid-turn' },
    });
    const stunned = value(inflictCondition(state, 'a', { type: 'stunned', turns: 1 }));
    expect(rescueAlly(stunned, 'b')).toMatchObject({ ok: false, error: { code: 'incapacitated' } });
    expect(stunned.rescuedBy).toEqual([]);
    expect(stunned.encounter.combatants[1]?.status).toBe('downed');
  });

  it('keeps rescue usage per combat, not carried in the encounter', () => {
    const rescued = value(rescueAlly(downed(start(), 'b'), 'b'));
    expect(value(createConditionCombat(rescued.encounter, value(createRandomState(42)))).rescuedBy).toEqual([]);
  });
});
