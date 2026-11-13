import { describe, expect, it } from 'vitest';
import {
  createConditionCombat, createRandomState, inflictCondition, beginCombatTurn, endCombatTurn,
  combatAttack, previewTurns,
} from '../src/index.js';
import type { ConditionCombat, ConditionResult, EncounterState } from '../src/index.js';

function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function initial(): ConditionCombat {
  const encounter: EncounterState = { encounterId: 'test', combatants: [
    { id: 'a', actorId: 'ally', side: 'ally', position: 0, hp: 20, maxHp: 20, speed: 20, abilityIds: [], status: 'alive' },
    { id: 'b', actorId: 'enemy', side: 'enemy', position: 0, hp: 12, maxHp: 12, speed: 10, abilityIds: [], status: 'alive' },
  ] };
  return value(createConditionCombat(encounter, value(createRandomState(1327033443))));
}
function effect(state: ConditionCombat, type: string) {
  return state.conditions.find((entry) => entry.type === type);
}
const attack = { attackBonus: 3, defense: 12, baseDamage: 5 };

describe('condition-aware turn lifecycle', () => {
  it('preserves the ordinary attack and turn sequence without conditions', () => {
    const original = initial();
    const started = value(beginCombatTurn(original));
    expect(started.turn?.actorId).toBe('a');
    const hit = value(combatAttack(started, 'b', attack));
    expect(hit.attack).toMatchObject({ naturalRoll: 9, total: 12, damage: 5 });
    expect(hit.state.encounter.combatants[1]?.hp).toBe(7);
    expect(combatAttack(hit.state, 'b', attack).ok).toBe(false);
    expect(beginCombatTurn(started).ok).toBe(false);
    expect(endCombatTurn(original).ok).toBe(false);
    expect(value(beginCombatTurn(value(endCombatTurn(hit.state)))).turn?.actorId).toBe('a');
    expect(original.encounter.combatants[1]?.hp).toBe(12);
  });

  it('poisons at turn start even while stunned, and counts blocked owner turns', () => {
    let state = value(inflictCondition(initial(), 'a', { type: 'poisoned', turns: 2, damage: 2 }));
    state = value(inflictCondition(state, 'a', { type: 'stunned', turns: 1 }));
    state = value(beginCombatTurn(state));
    expect(state.encounter.combatants[0]?.hp).toBe(18);
    const before = JSON.stringify(state);
    expect(combatAttack(state, 'b', attack)).toMatchObject({ ok: false, error: { code: 'incapacitated' } });
    expect(JSON.stringify(state)).toBe(before);
    state = value(endCombatTurn(state));
    expect(effect(state, 'stunned')).toBeUndefined();
    expect(effect(state, 'poisoned')?.turns).toBe(1);
    state = value(beginCombatTurn(state));
    expect(state.encounter.combatants[0]?.hp).toBe(16);
    expect(value(combatAttack(state, 'b', attack)).attack.hit).toBe(true);
    expect(value(endCombatTurn(state)).conditions).toEqual([]);
  });

  it('extends poison duration without stacking damage: 2 remaining plus 3 becomes 5', () => {
    let state = value(inflictCondition(initial(), 'a', { type: 'poisoned', turns: 2, damage: 2 }));
    state = value(inflictCondition(state, 'a', { type: 'poisoned', turns: 3, damage: 2 }));
    expect(state.conditions).toHaveLength(1);
    expect(effect(state, 'poisoned')?.turns).toBe(5);
    expect(value(beginCombatTurn(state)).encounter.combatants[0]?.hp).toBe(18);
  });

  it('prone halves speed once, preserves readiness and restores speed on expiry', () => {
    let state = value(endCombatTurn(value(beginCombatTurn(initial()))));
    expect(state.timeline.actors[1]?.readiness).toBe(50);
    state = value(inflictCondition(state, 'b', { type: 'prone', turns: 1 }));
    state = value(inflictCondition(state, 'b', { type: 'prone', turns: 1 }));
    expect(state.timeline.actors[1]).toMatchObject({ speed: 5, readiness: 50 });
    expect(effect(state, 'prone')?.turns).toBe(2);
    expect(value(previewTurns(state.timeline)).find((turn) => turn.actorId === 'b')?.time).toBe(15);
    while (effect(state, 'prone')) state = value(endCombatTurn(value(beginCombatTurn(state))));
    expect(state.timeline.actors[1]?.speed).toBe(10);
    expect(state.encounter.combatants[1]?.speed).toBe(10);
  });

  it('prone reduces attack and defense by two without blocking action', () => {
    const proneAttacker = value(inflictCondition(initial(), 'a', { type: 'prone', turns: 2 }));
    const miss = value(combatAttack(value(beginCombatTurn(proneAttacker)), 'b', attack));
    expect(miss.attack).toMatchObject({ total: 10, hit: false });
    const proneTarget = value(inflictCondition(initial(), 'b', { type: 'prone', turns: 2 }));
    const hit = value(combatAttack(value(beginCombatTurn(proneTarget)), 'b', { ...attack, defense: 14 }));
    expect(hit.attack.hit).toBe(true);
  });

  it('new conditions applied during the owner turn do not immediately lose duration or tick poison', () => {
    let state = value(beginCombatTurn(initial()));
    state = value(inflictCondition(state, 'a', { type: 'poisoned', turns: 1, damage: 2 }));
    expect(state.encounter.combatants[0]?.hp).toBe(20);
    state = value(endCombatTurn(state));
    expect(effect(state, 'poisoned')?.turns).toBe(1);
    state = value(beginCombatTurn(state));
    expect(state.encounter.combatants[0]?.hp).toBe(18);
    expect(value(endCombatTurn(state)).conditions).toEqual([]);
  });

  it('extends stun without stacking and still spends the current pre-existing condition turn', () => {
    let state = value(inflictCondition(initial(), 'a', { type: 'stunned', turns: 2 }));
    state = value(beginCombatTurn(state));
    state = value(inflictCondition(state, 'a', { type: 'stunned', turns: 3 }));
    expect(effect(state, 'stunned')?.turns).toBe(5);
    expect(effect(value(endCombatTurn(state)), 'stunned')?.turns).toBe(4);
  });

  it('expiry of prone never clears an independent stun', () => {
    let state = value(inflictCondition(initial(), 'a', { type: 'prone', turns: 1 }));
    state = value(inflictCondition(state, 'a', { type: 'stunned', turns: 2 }));
    state = value(endCombatTurn(value(beginCombatTurn(state))));
    expect(effect(state, 'prone')).toBeUndefined();
    expect(effect(state, 'stunned')?.turns).toBe(1);
    expect(state.timeline.actors[0]?.speed).toBe(20);
    state = value(beginCombatTurn(state));
    // The enemy is already ready at this timestamp; finish its turn first.
    if (state.turn?.actorId !== 'a') state = value(beginCombatTurn(value(endCombatTurn(state))));
    expect(combatAttack(state, 'b', attack)).toMatchObject({ ok: false, error: { code: 'incapacitated' } });
  });

  it.each(['a', 'b'])('lethal poison prevents %s acting and removes it from future scheduling', (id) => {
    let state = value(inflictCondition(initial(), id, { type: 'poisoned', turns: 2, damage: 20 }));
    do {
      state = value(beginCombatTurn(state));
      if (state.turn?.actorId === id) break;
      state = value(endCombatTurn(state));
    } while (true);
    expect(state.encounter.combatants.find((actor) => actor.id === id)).toMatchObject({
      hp: 0, status: id === 'a' ? 'downed' : 'dead',
    });
    expect(combatAttack(state, id === 'a' ? 'b' : 'a', attack).ok).toBe(false);
    state = value(endCombatTurn(state));
    expect(value(previewTurns(state.timeline)).every((turn) => turn.actorId !== id)).toBe(true);
  });

  it('rejects invalid applications without changing encounter, conditions, clock or RNG', () => {
    const state = initial();
    const before = JSON.stringify(state);
    for (const turns of [0, -1, 1.5, Infinity, NaN]) {
      expect(inflictCondition(state, 'a', { type: 'stunned', turns }).ok).toBe(false);
    }
    expect(inflictCondition(state, 'missing', { type: 'prone', turns: 1 }).ok).toBe(false);
    const extra = { type: 'stunned' as const, turns: 1, ignored: true };
    expect(inflictCondition(state, 'a', extra).ok).toBe(false);
    const poisoned = value(inflictCondition(state, 'a', { type: 'poisoned', turns: 1, damage: 2 }));
    expect(inflictCondition(poisoned, 'a', { type: 'poisoned', turns: 1, damage: 3 }).ok).toBe(false);
    const long = value(inflictCondition(state, 'a', { type: 'stunned', turns: Number.MAX_SAFE_INTEGER }));
    expect(inflictCondition(long, 'a', { type: 'stunned', turns: 1 }).ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
    const started = value(beginCombatTurn(state));
    const snapshot = JSON.stringify(started);
    const extraAttack = { ...attack, attackerId: 'b' };
    expect(combatAttack(started, 'b', extraAttack).ok).toBe(false);
    expect(combatAttack(started, 'missing', attack).ok).toBe(false);
    expect(JSON.stringify(started)).toBe(snapshot);
  });
});
