import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import {
  loadContent, createEncounter, createConditionCombat, createRandomState, createAbilityUses,
  beginCombatTurn, inflictCondition, useAttackAbility, useContentAttack,
} from '../src/index.js';
import type { ConditionResult } from '../src/index.js';

function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
const command = { abilityId: 'test-strike', targetId: 'enemy-2', attackBonus: 3, defense: 12 };
function setup(seed = 1327033443, source = structuredClone(prototype)) {
  const content = value(loadContent(JSON.stringify(source)));
  const encounter = value(createEncounter(content, 'test-4v2'));
  const combat = value(beginCombatTurn(value(createConditionCombat(encounter, value(createRandomState(seed))))));
  const uses = value(createAbilityUses(encounter, [{ abilityId: 'test-strike', maxUses: 2 }]));
  return { content, combat, uses };
}

describe('validated JSON attack execution', () => {
  it('reads base damage from content, preserves free reach, and matches the existing action API', () => {
    const { content, combat, uses } = setup();
    const before = JSON.stringify({ content, combat, uses });
    const executed = value(useContentAttack(content, combat, uses, command));
    const previous = value(useAttackAbility(combat, uses, 'test-strike', 'enemy-2', {
      attackBonus: 3, defense: 12, baseDamage: 3,
    }));
    expect(executed).toEqual(previous);
    expect(executed.combat.encounter.combatants[5]).toMatchObject({ hp: 9 });
    expect(executed.combat.encounter.combatants[4]).toMatchObject({ hp: 12 });
    expect(executed.uses[0]?.remaining).toBe(1);
    expect(executed.combat.turn?.acted).toBe(true);
    expect(JSON.stringify({ content, combat, uses })).toBe(before);
  });

  it('lets a renamed JSON-only ability change damage without changing engine code', () => {
    const source = structuredClone(prototype);
    source.abilities[0]!.id = 'data-only-strike';
    source.abilities[0]!.effects[0]!.amount = 4;
    for (const actor of source.actors) actor.abilityIds[0] = 'data-only-strike';
    const content = value(loadContent(JSON.stringify(source)));
    const encounter = value(createEncounter(content, 'test-4v2'));
    const combat = value(beginCombatTurn(value(createConditionCombat(encounter, value(createRandomState(1327033443))))));
    const result = value(useContentAttack(content, combat, value(createAbilityUses(encounter)), {
      ...command, abilityId: 'data-only-strike',
    }));
    expect(result.attack.damage).toBe(4);
    expect(result.combat.encounter.combatants[5]?.hp).toBe(8);
  });

  it.each([[4071982377, 0], [2777441841, 6]])('keeps natural-roll rules for seed %s', (seed, damage) => {
    const { content, combat, uses } = setup(seed);
    const result = value(useContentAttack(content, combat, uses, command));
    expect(result.attack.damage).toBe(damage);
    expect(result.combat.encounter.combatants[5]?.hp).toBe(12 - damage);
    expect(result.uses[0]?.remaining).toBe(1);
    expect(result.combat.turn?.acted).toBe(true);
  });

  it('rejects missing abilities, invalid targets and unsupported caller damage without spending', () => {
    const { content, combat, uses } = setup();
    const before = JSON.stringify({ content, combat, uses });
    const extra = { ...command, baseDamage: 999 };
    expect(useContentAttack(content, combat, uses, extra)).toMatchObject({ ok: false, error: { path: 'baseDamage' } });
    expect(useContentAttack(content, combat, uses, { ...command, abilityId: 'missing' }).ok).toBe(false);
    expect(useContentAttack(content, combat, uses, { ...command, targetId: 'missing' }).ok).toBe(false);
    expect(JSON.stringify({ content, combat, uses })).toBe(before);
  });

  it('rejects healing and multiple effects rather than silently skipping them', () => {
    const source = structuredClone(prototype);
    source.abilities[0]!.effects.push({ type: 'damage', amount: 3 });
    const { content, combat, uses } = setup(1327033443, source);
    const before = JSON.stringify({ combat, uses });
    for (const abilityId of ['test-strike', 'test-heal']) {
      expect(useContentAttack(content, combat, uses, { ...command, abilityId }))
        .toMatchObject({ ok: false, error: { code: 'unsupported-effects' } });
    }
    expect(JSON.stringify({ combat, uses })).toBe(before);
  });

  it('reuses incapacitation and exhaustion guards', () => {
    const { content, combat, uses } = setup();
    const stunned = value(inflictCondition(combat, 'ally-1', { type: 'stunned', turns: 1 }));
    expect(useContentAttack(content, stunned, uses, command))
      .toMatchObject({ ok: false, error: { code: 'incapacitated' } });
    const exhausted = uses.map((entry) => ({ ...entry, remaining: entry.maxUses === null ? null : 0 }));
    expect(useContentAttack(content, combat, exhausted, command))
      .toMatchObject({ ok: false, error: { code: 'uses-exhausted' } });
  });
});
