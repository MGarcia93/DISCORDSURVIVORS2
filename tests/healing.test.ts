import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import {
  loadContent, createEncounter, createRandomState, createConditionCombat, beginCombatTurn,
  endCombatTurn, createAbilityUses, useContentHeal, useContentAttack, useAttackAbility, inflictCondition,
} from '../src/index.js';
import type { ConditionResult } from '../src/index.js';
function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
const command = { abilityId: 'test-heal', targetId: 'ally-2' };
function setup(hp = 10, maxHp = 20) {
  const content = value(loadContent(JSON.stringify(prototype)));
  const encounter = value(createEncounter(content, 'test-4v2'));
  encounter.combatants[1]!.hp = hp;
  encounter.combatants[1]!.maxHp = maxHp;
  const combat = value(beginCombatTurn(value(createConditionCombat(encounter, value(createRandomState(42))))));
  const uses = value(createAbilityUses(encounter, [{ abilityId: 'test-heal', maxUses: 1 }]));
  return { content, combat, uses };
}
describe('fixed JSON healing', () => {
  it('heals the JSON amount, spends the action and one charge, and leaves RNG and inputs untouched', () => {
    const { content, combat, uses } = setup();
    const before = JSON.stringify({ content, combat, uses });
    const result = value(useContentHeal(content, combat, uses, command));
    expect(result.healed).toBe(2);
    expect(result.combat.encounter.combatants[1]?.hp).toBe(12);
    expect(result.combat.encounter.combatants.filter((actor) => actor.id !== 'ally-2'))
      .toEqual(combat.encounter.combatants.filter((actor) => actor.id !== 'ally-2'));
    expect(result.combat.random).toEqual(combat.random);
    expect(result.combat.timeline).toEqual(combat.timeline);
    expect(result.combat.turn?.acted).toBe(true);
    expect(result.uses.find((entry) => entry.actorId === 'ally-1' && entry.abilityId === 'test-heal')?.remaining).toBe(0);
    expect(JSON.stringify({ content, combat, uses })).toBe(before);
    result.combat.encounter.combatants[0]!.abilityIds.push('local');
    expect(combat.encounter.combatants[0]!.abilityIds).toEqual(['test-strike', 'test-heal']);
  });
  it('caps healing and reports the actual gain, including at full HP', () => {
    for (const [hp, healed] of [[19, 1], [20, 0]]) {
      const { content, combat, uses } = setup(hp);
      const result = value(useContentHeal(content, combat, uses, command));
      expect(result.healed).toBe(healed);
      expect(result.combat.encounter.combatants[1]?.hp).toBe(20);
      expect(result.combat.turn?.acted).toBe(true);
      // Independent verifier probe: an exhausted skill still wins over an invalid target.
      expect(useAttackAbility(combat, result.uses, 'test-heal', 'missing', {
        attackBonus: 3, defense: 12, baseDamage: 3,
      })).toEqual({
        ok: false,
        error: { code: 'uses-exhausted', path: 'abilityId', message: 'Ability uses exhausted until recovery' },
      });
    }
  });
  it('caps safely without overflowing when max HP is a safe-integer boundary', () => {
    const { content, combat, uses } = setup(Number.MAX_SAFE_INTEGER - 1, Number.MAX_SAFE_INTEGER);
    const result = value(useContentHeal(content, combat, uses, command));
    expect(result.healed).toBe(1);
    expect(result.combat.encounter.combatants[1]?.hp).toBe(Number.MAX_SAFE_INTEGER);
  });
  it.each(['downed', 'dead'] as const)('never revives a %s target or spends a charge on rejection', (status) => {
    const { content, combat, uses } = setup();
    combat.encounter.combatants[1]!.status = status;
    combat.encounter.combatants[1]!.hp = 0;
    const before = JSON.stringify({ combat, uses });
    expect(useContentHeal(content, combat, uses, command)).toMatchObject({ ok: false, error: { code: 'invalid-target' } });
    expect(JSON.stringify({ combat, uses })).toBe(before);
  });
  it('respects stun, living healer, unused turn, equipped ability, exhaustion and missing targets', () => {
    const { content, combat, uses } = setup();
    const before = JSON.stringify({ combat, uses });
    const stunned = value(inflictCondition(combat, 'ally-1', { type: 'stunned', turns: 1 }));
    expect(useContentHeal(content, stunned, uses, command)).toMatchObject({ ok: false, error: { code: 'incapacitated' } });
    expect(useContentHeal(content, { ...combat, turn: null }, uses, command).ok).toBe(false);
    expect(useContentHeal(content, combat, uses, { ...command, targetId: 'missing' }).ok).toBe(false);
    const healed = value(useContentHeal(content, combat, uses, command));
    expect(useContentHeal(content, healed.combat, healed.uses, command).ok).toBe(false);
    const next = value(beginCombatTurn(value(endCombatTurn(healed.combat))));
    // All allies are initially ready; test the depleted ledger against its owning actor's fresh turn.
    expect(useContentHeal(content, { ...next, turn: { actorId: 'ally-1', acted: false } }, healed.uses, command))
      .toMatchObject({ ok: false, error: { code: 'uses-exhausted' } });
    const notEquipped = { ...combat, turn: { actorId: 'enemy-1', acted: false } };
    expect(useContentHeal(content, notEquipped, uses, command).ok).toBe(false);
    const dead = structuredClone(combat);
    dead.encounter.combatants[0]!.status = 'dead';
    dead.encounter.combatants[0]!.hp = 0;
    expect(useContentHeal(content, dead, uses, command).ok).toBe(false);
    expect(JSON.stringify({ combat, uses })).toBe(before);
  });
  it('allows free reach and repeatable healing when no use limit is configured', () => {
    const { content, combat } = setup();
    const uses = value(createAbilityUses(combat.encounter));
    const result = value(useContentHeal(content, combat, uses, { ...command, targetId: 'enemy-2' }));
    expect(result.healed).toBe(0);
    expect(result.uses.every((entry) => entry.remaining === null)).toBe(true);
  });
  it('reads a renamed healing definition with a different amount entirely from JSON', () => {
    const source = structuredClone(prototype);
    source.abilities[1]!.id = 'another-heal';
    source.abilities[1]!.effects[0]!.amount = 7;
    source.actors[0]!.abilityIds[1] = 'another-heal';
    const content = value(loadContent(JSON.stringify(source)));
    const encounter = value(createEncounter(content, 'test-4v2'));
    encounter.combatants[1]!.hp = 1;
    const combat = value(beginCombatTurn(value(createConditionCombat(encounter, value(createRandomState(42))))));
    const result = value(useContentHeal(content, combat, value(createAbilityUses(encounter)), { ...command, abilityId: 'another-heal' }));
    expect(result.healed).toBe(7);
    expect(result.combat.encounter.combatants[1]?.hp).toBe(8);
  });
  it('rejects unknown command fields, missing skills, damage and multi-effect definitions atomically', () => {
    const { content, combat, uses } = setup();
    const before = JSON.stringify({ combat, uses });
    const extended = { ...command, amount: 999 };
    expect(useContentHeal(content, combat, uses, extended)).toMatchObject({ ok: false, error: { path: 'amount' } });
    expect(useContentHeal(content, combat, uses, { ...command, abilityId: 'missing' }).ok).toBe(false);
    expect(useContentHeal(content, combat, uses, { ...command, abilityId: 'test-strike' }))
      .toMatchObject({ ok: false, error: { code: 'unsupported-effects' } });
    const source = structuredClone(prototype);
    source.abilities[1]!.effects.push({ type: 'heal', amount: 2 });
    const multi = value(loadContent(JSON.stringify(source)));
    expect(useContentHeal(multi, combat, uses, command)).toMatchObject({ ok: false, error: { code: 'unsupported-effects' } });
    expect(JSON.stringify({ combat, uses })).toBe(before);
  });
  it('preserves attack charge consumption, miss handling and rejection behavior through the shared helper', () => {
    const { content, combat } = setup();
    const uses = value(createAbilityUses(combat.encounter, [{ abilityId: 'test-strike', maxUses: 1 }]));
    const attack = { abilityId: 'test-strike', targetId: 'enemy-2', attackBonus: 3, defense: 12 };
    const missed = { ...combat, random: value(createRandomState(4071982377)) };
    const result = value(useContentAttack(content, missed, uses, attack));
    expect(result.attack.damage).toBe(0);
    expect(result.uses[0]?.remaining).toBe(0);
    expect(result.combat.turn?.acted).toBe(true);
    expect(useContentAttack(content, combat, uses, { ...attack, targetId: 'missing' }).ok).toBe(false);
    expect(uses[0]?.remaining).toBe(1);
  });
});
