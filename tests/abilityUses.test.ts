import { describe, expect, it } from 'vitest';
import {
  createAbilityUses, useAttackAbility, restoreAbilityUses, createConditionCombat, createRandomState,
  beginCombatTurn, endCombatTurn, inflictCondition,
} from '../src/index.js';
import type { EncounterState, ConditionResult } from '../src/index.js';

function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function encounter(): EncounterState {
  return { encounterId: 'first', combatants: [
    { id: 'a', actorId: 'hero', side: 'ally', position: 0, hp: 100, maxHp: 100, speed: 20, abilityIds: ['basic', 'special'], status: 'alive' },
    { id: 'b', actorId: 'hero', side: 'ally', position: 1, hp: 100, maxHp: 100, speed: 10, abilityIds: ['basic', 'special'], status: 'alive' },
    { id: 'e', actorId: 'enemy', side: 'enemy', position: 0, hp: 100, maxHp: 100, speed: 5, abilityIds: ['special'], status: 'alive' },
  ] };
}
function combat(seed = 1327033443, source = encounter()) {
  return value(beginCombatTurn(value(createConditionCombat(source, value(createRandomState(seed))))));
}
const attack = { attackBonus: 3, defense: 12, baseDamage: 1 };
const limits = [{ abilityId: 'special', maxUses: 2 }];

describe('optional ability use limits', () => {
  it('makes abilities repeatable by default, including non-basic abilities', () => {
    let uses = value(createAbilityUses(encounter()));
    let state = combat();
    for (let i = 0; i < 8; i++) {
      const used = value(useAttackAbility(state, uses, 'special', 'e', attack));
      uses = used.uses;
      expect(uses.every((entry) => entry.remaining === null)).toBe(true);
      state = value(beginCombatTurn(value(endCombatTurn(used.combat))));
    }
  });

  it('tracks configured charges per instance, not per definition or party', () => {
    const uses = value(createAbilityUses(encounter(), limits));
    const used = value(useAttackAbility(combat(), uses, 'special', 'e', attack));
    expect(used.uses.find((entry) => entry.actorId === 'a' && entry.abilityId === 'special')?.remaining).toBe(1);
    expect(used.uses.find((entry) => entry.actorId === 'b' && entry.abilityId === 'special')?.remaining).toBe(2);
    expect(uses.find((entry) => entry.actorId === 'a' && entry.abilityId === 'special')?.remaining).toBe(2);
    expect(used.combat.encounter.combatants[2]?.hp).toBe(99);
    expect(used.combat.turn?.acted).toBe(true);
  });

  it('spends a charge on a rolled miss and leaves the basic attack unlimited', () => {
    const used = value(useAttackAbility(combat(4071982377), value(createAbilityUses(encounter(), limits)), 'special', 'e', attack));
    expect(used.attack.hit).toBe(false);
    expect(used.combat.encounter.combatants[2]?.hp).toBe(100);
    expect(used.uses[1]?.remaining).toBe(1);
    expect(used.uses[0]?.remaining).toBeNull();
    expect(used.combat.turn?.acted).toBe(true);
  });

  it('rejects exhausted abilities before changing RNG, HP, turn or charges', () => {
    let uses = value(createAbilityUses(encounter(), [{ abilityId: 'special', maxUses: 1 }]));
    const used = value(useAttackAbility(combat(), uses, 'special', 'e', attack));
    uses = used.uses;
    const state = value(beginCombatTurn(value(endCombatTurn(used.combat))));
    const before = JSON.stringify({ state, uses });
    expect(useAttackAbility(state, uses, 'special', 'e', attack)).toMatchObject({ ok: false, error: { code: 'uses-exhausted' } });
    expect(JSON.stringify({ state, uses })).toBe(before);
    expect(useAttackAbility(state, uses, 'basic', 'e', attack).ok).toBe(true);
  });

  it('does not spend on invalid targets, attacks, missing abilities or blocked turns', () => {
    const state = combat();
    const uses = value(createAbilityUses(encounter(), limits));
    const before = JSON.stringify({ state, uses });
    expect(useAttackAbility(state, uses, 'special', 'missing', attack).ok).toBe(false);
    expect(useAttackAbility(state, uses, 'special', 'e', { ...attack, baseDamage: 0 }).ok).toBe(false);
    expect(useAttackAbility(state, uses, 'unknown', 'e', attack).ok).toBe(false);
    expect(useAttackAbility(state, [], 'basic', 'e', attack).ok).toBe(false);
    const stunned = value(inflictCondition(state, 'a', { type: 'stunned', turns: 1 }));
    expect(useAttackAbility(stunned, uses, 'special', 'e', attack).ok).toBe(false);
    const used = value(useAttackAbility(state, uses, 'special', 'e', attack));
    expect(useAttackAbility(used.combat, used.uses, 'special', 'e', attack).ok).toBe(false);
    expect(JSON.stringify({ state, uses })).toBe(before);
  });

  it('retains spent charges when the same roster enters another encounter', () => {
    const used = value(useAttackAbility(combat(), value(createAbilityUses(encounter(), limits)), 'special', 'e', attack));
    const next = encounter();
    const state = combat(1327033443, { ...next, encounterId: 'second' });
    const again = value(useAttackAbility(state, used.uses, 'special', 'e', attack));
    expect(again.uses[1]?.remaining).toBe(0);
    expect(again.combat.encounter.encounterId).toBe('second');
  });

  it('explicit recovery restores living allies only, without healing or reviving', () => {
    let uses = value(createAbilityUses(encounter(), limits));
    uses = uses.map((entry) => ({ ...entry, remaining: entry.maxUses === null ? null : 0 }));
    const roster = encounter();
    roster.combatants[0]!.hp = 23;
    roster.combatants[1]!.status = 'dead';
    roster.combatants[1]!.hp = 0;
    const before = JSON.stringify({ roster, uses });
    const restored = restoreAbilityUses(uses, roster);
    expect(restored[1]?.remaining).toBe(2);
    expect(restored[3]?.remaining).toBe(0);
    expect(restored[4]?.remaining).toBe(0);
    expect(JSON.stringify({ roster, uses })).toBe(before);
    roster.combatants[0]!.status = 'downed';
    expect(restoreAbilityUses(uses, roster)[1]?.remaining).toBe(0);
  });

  it.each([0, -1, 1.5, NaN, Infinity])('rejects invalid maxUses %s', (maxUses) => {
    const source = encounter();
    const before = JSON.stringify(source);
    expect(createAbilityUses(source, [{ abilityId: 'special', maxUses }]).ok).toBe(false);
    expect(JSON.stringify(source)).toBe(before);
  });

  it('rejects duplicate limits, unknown abilities and unsupported options', () => {
    const source = encounter();
    expect(createAbilityUses(source, [...limits, ...limits]).ok).toBe(false);
    expect(createAbilityUses(source, [{ abilityId: 'missing', maxUses: 2 }]).ok).toBe(false);
    const extended = [{ ...limits[0]!, cooldown: 2 }];
    expect(createAbilityUses(source, extended).ok).toBe(false);
    source.combatants[1] = { ...source.combatants[1]!, id: source.combatants[0]!.id };
    expect(createAbilityUses(source, limits).ok).toBe(false);
  });
});
