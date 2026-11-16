import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import {
  loadContent, createEncounter, createConditionCombat, createRandomState, createAbilityUses,
  beginCombatTurn, useContentAttack, useContentMultiAttack, inflictCondition,
  endCombatTurn, combatAttack, rollD20,
} from '../src/index.js';
import type { ConditionResult, ConditionInput } from '../src/index.js';
function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function source(onHit: unknown, hits = 1) {
  return { ...prototype, abilities: prototype.abilities.map((ability, index) => index === 0
    ? { ...ability, effects: Array.from({ length: hits }, () => ({ type: 'damage', amount: 1 })), onHit }
    : ability) };
}
function setup(conditions: readonly ConditionInput[], seed = 1, hits = 1) {
  const content = value(loadContent(JSON.stringify(source(conditions, hits))));
  const encounter = value(createEncounter(content, 'test-4v2'));
  const combat = value(beginCombatTurn(value(createConditionCombat(encounter, value(createRandomState(seed))))));
  const uses = value(createAbilityUses(encounter, [{ abilityId: 'test-strike', maxUses: 2 }]));
  return { content, combat, uses };
}
const command = { abilityId: 'test-strike', targetId: 'enemy-2', attackBonus: 3, defense: 12 };
const conditions: readonly ConditionInput[] = [
  { type: 'poisoned', turns: 2, damage: 2 }, { type: 'stunned', turns: 2 }, { type: 'prone', turns: 2 },
];
const digest = (input: unknown) => createHash('sha256').update(JSON.stringify(input)).digest('hex');
describe('attack-attached conditions require a hit', () => {
  it('loads and recursively freezes optional onHit data without changing old definitions', () => {
    const content = value(loadContent(JSON.stringify(source(conditions))));
    const ability = content.abilities[0]!;
    expect(ability.onHit).toEqual(conditions);
    expect(Object.isFrozen(ability.onHit)).toBe(true);
    expect(Object.isFrozen(ability.onHit?.[0])).toBe(true);
    const original = value(loadContent(JSON.stringify(prototype)));
    expect(original).toEqual(prototype);
    expect(Object.keys(original.abilities[0]!)).toEqual(['id', 'name', 'effects', 'target']);
  });
  it.each(conditions)('applies $type on a hit, never on a natural-one miss', (condition) => {
    for (const [seed, hit] of [[1, true], [4071982377, false]] as const) {
      const { content, combat, uses } = setup([condition], seed);
      const before = JSON.stringify({ content, combat, uses });
      const result = value(useContentAttack(content, combat, uses, command));
      expect(result.attack.hit).toBe(hit);
      expect(result.combat.conditions).toEqual(hit ? [{ ...condition, actorId: 'enemy-2', fresh: false }] : []);
      expect(result.combat.encounter.combatants[5]?.hp).toBe(hit ? 11 : 12);
      expect(result.uses[0]?.remaining).toBe(1);
      expect(result.combat.random.value).toBe(hit ? 270369 : 1);
      expect(JSON.stringify({ content, combat, uses })).toBe(before);
    }
  });
  it('does not apply conditions on an ordinary failed total either', () => {
    const { content, combat, uses } = setup(conditions);
    const result = value(useContentAttack(content, combat, uses, { ...command, defense: 99 }));
    expect(result.attack.hit).toBe(false);
    expect(result.combat.conditions).toEqual([]);
  });
  it('applies all attached effects once on a critical without doubling durations or poison damage', () => {
    const { content, combat, uses } = setup(conditions, 2777441841);
    const result = value(useContentAttack(content, combat, uses, command));
    expect(result.attack).toMatchObject({ critical: true, damage: 2 });
    expect(result.combat.conditions).toEqual(conditions.map((entry) => ({ ...entry, actorId: 'enemy-2', fresh: false })));
    expect(result.combat.timeline.actors.find((entry) => entry.id === 'enemy-2')?.speed).toBe(4);
    expect(result.combat.encounter.combatants[5]?.hp).toBe(10);
  });
  it('gates each multi-hit separately and extends duration only for successful hits', () => {
    for (const [seed, turns] of [[4071982377, 2], [1, 4]]) {
      const { content, combat, uses } = setup(conditions, seed, 2);
      const result = value(useContentMultiAttack(content, combat, uses, command));
      expect(result.combat.conditions.map((entry) => entry.turns)).toEqual([turns, turns, turns]);
      expect(result.combat.timeline.actors.find((entry) => entry.id === 'enemy-2')?.speed).toBe(4);
      expect(result.uses[0]?.remaining).toBe(1);
    }
  });
  it('lets the next hit observe prone defense from the previous successful hit', () => {
    const { content, combat, uses } = setup([{ type: 'prone', turns: 1 }], 2777441841, 2);
    const result = value(useContentMultiAttack(content, combat, uses, { ...command, defense: 18 }));
    expect(result.attacks.map((entry) => [entry.naturalRoll, entry.hit])).toEqual([[20, true], [13, true]]);
    expect(result.combat.conditions[0]?.turns).toBe(2);
  });
  it('skips onHit after lethal damage instead of trying to poison a dead target', () => {
    const { content, combat, uses } = setup(conditions);
    combat.encounter.combatants[5]!.hp = 1;
    const result = value(useContentAttack(content, combat, uses, command));
    expect(result.combat.encounter.combatants[5]).toMatchObject({ hp: 0, status: 'dead' });
    expect(result.combat.conditions).toEqual([]);
  });
  it('rejects incompatible poison reapplication atomically after a hit, but skips it on a miss', () => {
    const { content, combat, uses } = setup([{ type: 'prone', turns: 1 }, { type: 'poisoned', turns: 2, damage: 2 }]);
    const poisoned = value(inflictCondition(combat, 'enemy-2', { type: 'poisoned', turns: 1, damage: 3 }));
    const before = JSON.stringify({ poisoned, uses });
    expect(useContentAttack(content, poisoned, uses, command).ok).toBe(false);
    expect(JSON.stringify({ poisoned, uses })).toBe(before);
    const missed = value(useContentAttack(content, { ...poisoned, random: value(createRandomState(4071982377)) }, uses, command));
    expect(missed.combat.conditions).toEqual(poisoned.conditions);
  });
  it.each([
    null, [], [{ type: 'unknown', turns: 1 }], [{ type: 'stunned', turns: 0 }],
    [{ type: 'prone', turns: 1, damage: 2 }], [{ type: 'poisoned', turns: 1 }],
    [{ type: 'poisoned', turns: 1, damage: -1 }], [{ type: 'stunned', turns: 1, ignored: true }],
  ])('rejects malformed onHit data %#', (onHit) => {
    expect(loadContent(JSON.stringify(source(onHit))).ok).toBe(false);
  });
  it('refuses attack-attached effects on healing definitions', () => {
    const raw = { ...prototype, abilities: prototype.abilities.map((ability) => ({ ...ability, onHit: conditions })) };
    expect(loadContent(JSON.stringify(raw))).toMatchObject({ ok: false, error: { path: 'abilities[1].onHit' } });
  });

  it('preserves self-hit freshness and delays poison until the next owner turn', () => {
    const { content, combat, uses } = setup(conditions);
    const actorId = combat.turn!.actorId;
    const result = value(useContentAttack(content, combat, uses, { ...command, targetId: actorId }));
    expect(result.combat.encounter.combatants[0]!.hp).toBe(19);
    expect(result.combat.conditions.every((effect) => effect.fresh && effect.turns === 2)).toBe(true);
    let state = value(endCombatTurn(result.combat));
    expect(state.conditions.every((effect) => !effect.fresh && effect.turns === 2)).toBe(true);
    for (let count = 0; count < 30; count++) {
      state = value(beginCombatTurn(state));
      if (state.turn!.actorId === actorId) break;
      state = value(endCombatTurn(state));
    }
    expect(state.turn!.actorId).toBe(actorId);
    expect(state.encounter.combatants[0]!.hp).toBe(17);
    expect(combatAttack(state, 'enemy-2', { attackBonus: 3, defense: 12, baseDamage: 1 })).toEqual({
      ok: false,
      error: { code: 'incapacitated', path: 'attackerId', message: 'Stunned actors cannot act' },
    });
    expect(value(endCombatTurn(state)).conditions.every((effect) => effect.turns === 1)).toBe(true);
  });

  it('publishes nothing after nested multi-hit condition rejection', () => {
    const { content, combat, uses } = setup([
      { type: 'prone', turns: 1 }, { type: 'poisoned', turns: 2, damage: 2 },
    ], 1, 2);
    const poisoned = value(inflictCondition(combat, 'enemy-2', { type: 'poisoned', turns: 1, damage: 3 }));
    const before = digest({ content, poisoned, uses });
    expect(useContentMultiAttack(content, poisoned, uses, command)).toEqual({
      ok: false,
      error: { code: 'invalid-condition', path: 'damage', message: 'Merging different poison strengths is not supported' },
    });
    expect(digest({ content, poisoned, uses })).toBe(before);
  });

  it.each(['enemy-2', 'ally-2'])('skips attachments and remaining RNG after lethal multi-hit on %s', (targetId) => {
    const { content, combat, uses } = setup(conditions, 1, 3);
    combat.encounter.combatants.find((actor) => actor.id === targetId)!.hp = 1;
    const before = digest({ content, combat, uses });
    const result = value(useContentMultiAttack(content, combat, uses, { ...command, targetId }));
    expect(result.attacks).toHaveLength(1);
    expect(result.combat.conditions).toEqual([]);
    expect(result.combat.encounter.combatants.find((actor) => actor.id === targetId)!.status)
      .toBe(targetId === 'ally-2' ? 'downed' : 'dead');
    expect(result.combat.random).toEqual(value(rollD20(combat.random)).random);
    expect(result.uses[0]!.remaining).toBe(1);
    expect(digest({ content, combat, uses })).toBe(before);
  });
});
