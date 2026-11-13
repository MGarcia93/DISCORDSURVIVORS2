import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import {
  loadContent, createEncounter, createRandomState, createConditionCombat, createAbilityUses,
  beginCombatTurn, endCombatTurn, inflictCondition, chooseEnemyAbility,
  exportCombatSnapshot, importCombatSnapshot, useContentAttack,
} from '../src/index.js';
import type { ConditionResult, EnemyActionRule } from '../src/index.js';
function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
const rule = (abilityId: string, rating: number): EnemyActionRule => ({ abilityId, rating, condition: { type: 'always' } });
const rules = [rule('test-strike', 6), rule('test-heal', 5), rule('heavy', 4), rule('low', 3)];
function source(ai: unknown) {
  return { ...prototype,
    abilities: [...prototype.abilities,
      { id: 'heavy', name: 'Heavy', effects: [{ type: 'damage', amount: 4 }] },
      { id: 'low', name: 'Low', effects: [{ type: 'damage', amount: 1 }] }],
    actors: prototype.actors.map((actor, i) => i === 1 ? { ...actor, abilityIds: ['test-strike', 'test-heal', 'heavy', 'low'], ai } : actor),
  };
}
function setup(ai: unknown = rules, seed = 4071982377) {
  const content = value(loadContent(JSON.stringify(source(ai))));
  const encounter = value(createEncounter(content, 'test-4v2'));
  let combat = value(createConditionCombat(encounter, value(createRandomState(seed))));
  for (let i = 0; i < 10; i++) {
    combat = value(beginCombatTurn(combat));
    if (combat.turn?.actorId === 'enemy-1') break;
    combat = value(endCombatTurn(combat));
  }
  const uses = value(createAbilityUses(encounter, [{ abilityId: 'test-strike', maxUses: 1 }]));
  return { content, combat, uses };
}
describe('RPG Maker MV enemy ability selection', () => {
  it.each([[4071982377, 'test-strike'], [3738612901, 'test-heal'], [1002290935, 'heavy']])(
    'preserves the original 3:2:1 rating tickets for seed %s', (seed, expected) => {
      const { content, combat, uses } = setup(rules, Number(seed));
      const result = value(chooseEnemyAbility(content, combat, uses));
      expect(result.abilityId).toBe(expected);
      expect(result.abilityId).not.toBe('low');
    },
  );
  it('rejects incomplete probability buckets without modulo bias and returns advanced RNG', () => {
    const { content, combat, uses } = setup(rules, 1820614127);
    const chosen = value(chooseEnemyAbility(content, combat, uses));
    expect(chosen).toEqual({ abilityId: 'heavy', random: { algorithm: 'xorshift32-v1', value: 5136978 } });
  });
  it('samples totals larger than twenty with multiple seeded dice rather than unreachable choices', () => {
    const { content, combat, uses } = setup(Array.from({ length: 8 }, () => rule('test-strike', 5)), 1);
    expect(value(chooseEnemyAbility(content, combat, uses))).toEqual({
      abilityId: 'test-strike', random: { algorithm: 'xorshift32-v1', value: 67634689 },
    });
  });
  it('matches an independent ticket oracle with distinct choices above twenty', () => {
    const choices = Array.from({ length: 8 }, (_, i) => rule(['test-strike', 'test-heal', 'heavy', 'low'][i % 4]!, 5));
    const { content, combat, uses } = setup(choices);
    for (let seed = 1; seed <= 400; seed++) {
      let state = seed;
      const die = () => {
        do {
          state ^= state << 13;
          state ^= state >>> 17;
          state ^= state << 5;
          state >>>= 0;
        } while (state > 4294967280);
        return (state - 1) % 20;
      };
      let sample: number;
      do { sample = die() * 20 + die(); } while (sample >= 384);
      const input = { ...combat, random: value(createRandomState(seed)) };
      const before = JSON.stringify({ content, input, uses });
      expect(value(chooseEnemyAbility(content, input, uses))).toEqual({
        abilityId: choices[Math.floor((sample % 24) / 3)]!.abilityId,
        random: { algorithm: 'xorshift32-v1', value: state },
      });
      expect(JSON.stringify({ content, input, uses })).toBe(before);
    }
  });
  it('filters unsupported high-rated effect mixtures before computing the rating maximum', () => {
    const input = source([rule('mixed', 9), rule('test-strike', 1)]);
    input.abilities.push({ id: 'mixed', name: 'Mixed', effects: [
      { type: 'damage', amount: 1 }, { type: 'heal', amount: 1 },
    ] });
    input.actors[1]!.abilityIds.push('mixed');
    const content = value(loadContent(JSON.stringify(input)));
    const { combat } = setup();
    combat.encounter.combatants[4]!.abilityIds.push('mixed');
    const uses = value(createAbilityUses(combat.encounter));
    expect(value(chooseEnemyAbility(content, combat, uses)).abilityId).toBe('test-strike');
    const restored = value(importCombatSnapshot(value(exportCombatSnapshot(content, combat, uses))));
    expect(chooseEnemyAbility(restored.content, restored.combat, restored.uses))
      .toEqual(chooseEnemyAbility(content, combat, uses));
  });
  it('filters by own HP before rating, using inclusive fractional ranges', () => {
    const hpRules: EnemyActionRule[] = [rule('test-strike', 5), {
      abilityId: 'test-heal', rating: 9, condition: { type: 'hp', min: 0, max: 0.25 },
    }];
    const { content, combat, uses } = setup(hpRules);
    expect(value(chooseEnemyAbility(content, combat, uses)).abilityId).toBe('test-strike');
    combat.encounter.combatants[4]!.hp = 3;
    expect(value(chooseEnemyAbility(content, combat, uses)).abilityId).toBe('test-heal');
    combat.encounter.combatants[4]!.hp = 4;
    expect(value(chooseEnemyAbility(content, combat, uses)).abilityId).toBe('test-strike');
  });
  it('filters by current conditions, and stun still prevents acting', () => {
    const stateRules: EnemyActionRule[] = [rule('test-strike', 5), {
      abilityId: 'test-heal', rating: 9, condition: { type: 'state', state: 'poisoned' },
    }];
    const { content, combat, uses } = setup(stateRules);
    const poisoned = value(inflictCondition(combat, 'enemy-1', { type: 'poisoned', turns: 2, damage: 2 }));
    expect(value(chooseEnemyAbility(content, poisoned, uses)).abilityId).toBe('test-heal');
    const stunned = value(inflictCondition(combat, 'enemy-1', { type: 'stunned', turns: 1 }));
    expect(chooseEnemyAbility(content, stunned, uses)).toMatchObject({ ok: false, error: { code: 'incapacitated' } });
  });
  it('filters exhausted/unequipped abilities before calculating maximum rating', () => {
    const { content, combat, uses } = setup([rule('test-strike', 9), rule('heavy', 4)]);
    const exhausted = uses.map((entry) => entry.actorId === 'enemy-1' && entry.abilityId === 'test-strike' ? { ...entry, remaining: 0 } : entry);
    expect(value(chooseEnemyAbility(content, combat, exhausted)).abilityId).toBe('heavy');
    combat.encounter.combatants[4]!.abilityIds = ['heavy'];
    expect(value(chooseEnemyAbility(content, combat, uses)).abilityId).toBe('heavy');
  });
  it('chooses without spending charges, advancing turns, changing HP or using the attack d20 result', () => {
    const { content, combat, uses } = setup([rule('test-strike', 5)], 1);
    const before = JSON.stringify({ combat, uses });
    const chosen = value(chooseEnemyAbility(content, combat, uses));
    expect(chosen.random.value).toBe(270369);
    expect(JSON.stringify({ combat, uses })).toBe(before);
    const executed = value(useContentAttack(content, { ...combat, random: chosen.random }, uses, {
      abilityId: chosen.abilityId!, targetId: 'ally-1', attackBonus: 3, defense: 12,
    }));
    expect(executed.attack.naturalRoll).toBe(9);
    expect(executed.attack.random.value).toBe(67634689);
    expect(executed.uses.find((entry) => entry.actorId === 'enemy-1' && entry.abilityId === 'test-strike')?.remaining).toBe(0);
  });
  it('returns no action without consuming RNG when no condition matches', () => {
    const { content, combat, uses } = setup([{ abilityId: 'test-heal', rating: 9, condition: { type: 'hp', min: 0, max: 0.1 } }]);
    expect(value(chooseEnemyAbility(content, combat, uses))).toEqual({ abilityId: null, random: combat.random });
  });
  it('is reproducible after snapshot restoration and freezes profile data', () => {
    const { content, combat, uses } = setup();
    const restored = value(importCombatSnapshot(value(exportCombatSnapshot(content, combat, uses))));
    expect(chooseEnemyAbility(restored.content, restored.combat, restored.uses)).toEqual(chooseEnemyAbility(content, combat, uses));
    expect(Object.isFrozen(restored.content.actors[1]?.ai?.[0]?.condition)).toBe(true);
    const original = value(loadContent(JSON.stringify(prototype)));
    expect(Object.hasOwn(original.actors[1]!, 'ai')).toBe(false);
    expect(original).toEqual(prototype);
  });
  it('refuses absent/used turns and missing profiles without inventing a fallback policy', () => {
    const { content, combat, uses } = setup();
    expect(chooseEnemyAbility(content, { ...combat, turn: null }, uses).ok).toBe(false);
    expect(chooseEnemyAbility(content, { ...combat, turn: { actorId: 'enemy-1', acted: true } }, uses).ok).toBe(false);
    const original = value(loadContent(JSON.stringify(prototype)));
    expect(chooseEnemyAbility(original, combat, uses)).toMatchObject({ ok: false, error: { code: 'missing-ai-profile' } });
  });
  it.each([
    [], [{ ...rule('test-strike', 5), ignored: true }], [rule('missing', 5)],
    [rule('test-strike', 0)], [rule('test-strike', 10)], [rule('test-strike', 1.5)],
    [{ abilityId: 'test-strike', rating: 5, condition: { type: 'hp', min: 0.9, max: 0.1 } }],
    [{ abilityId: 'test-strike', rating: 5, condition: { type: 'hp', min: -1, max: 1 } }],
    [{ abilityId: 'test-strike', rating: 5, condition: { type: 'state', state: 'unknown' } }],
    [{ abilityId: 'test-strike', rating: 5, condition: { type: 'turn', every: 3 } }],
  ].map((ai) => [ai]))('strictly rejects invalid or unsupported profile %#', (ai) => {
    expect(loadContent(JSON.stringify(source(ai))).ok).toBe(false);
  });
});
