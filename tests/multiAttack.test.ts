import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import {
  loadContent, createEncounter, createConditionCombat, createRandomState, beginCombatTurn,
  endCombatTurn, createAbilityUses, useContentMultiAttack, useContentAttack, inflictCondition,
} from '../src/index.js';
import type { ConditionResult, Effect } from '../src/index.js';
function value<T>(r: ConditionResult<T>): T {
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
}
const command = { abilityId: 'test-strike', targetId: 'enemy-2', attackBonus: 3, defense: 12 };
function setup(seed = 1, effects: readonly Effect[] = [{ type: 'damage', amount: 2 }, { type: 'damage', amount: 3 }]) {
  const source = { ...structuredClone(prototype), abilities: prototype.abilities.map((ability, i) => (
    i === 0 ? { ...ability, effects } : ability
  )) };
  const content = value(loadContent(JSON.stringify(source)));
  const encounter = value(createEncounter(content, 'test-4v2'));
  const combat = value(beginCombatTurn(value(createConditionCombat(encounter, value(createRandomState(seed))))));
  const uses = value(createAbilityUses(encounter, [{ abilityId: 'test-strike', maxUses: 2 }]));
  return { content, combat, uses };
}
describe('one-action multi-hit JSON attacks', () => {
  it('rolls separately for each hit, applies ordered amounts and spends one action/charge', () => {
    const { content, combat, uses } = setup();
    const before = JSON.stringify({ content, combat, uses });
    const result = value(useContentMultiAttack(content, combat, uses, command));
    expect(result.attacks.map((hit) => [hit.naturalRoll, hit.damage])).toEqual([[9, 2], [9, 3]]);
    expect(result.combat.encounter.combatants[5]?.hp).toBe(7);
    expect(result.combat.encounter.combatants[4]?.hp).toBe(12);
    expect(result.combat.random.value).toBe(67634689);
    expect(result.combat.turn?.acted).toBe(true);
    expect(result.uses[0]?.remaining).toBe(1);
    expect(result.combat.timeline).toEqual(combat.timeline);
    expect(useContentMultiAttack(content, result.combat, result.uses, command).ok).toBe(false);
    expect(JSON.stringify({ content, combat, uses })).toBe(before);
  });
  it('continues after a natural-one miss and can hit on the next roll', () => {
    const { content, combat, uses } = setup(4071982377);
    const result = value(useContentMultiAttack(content, combat, uses, command));
    expect(result.attacks.map((hit) => [hit.naturalRoll, hit.hit, hit.damage])).toEqual([[1, false, 0], [9, true, 3]]);
    expect(result.combat.encounter.combatants[5]?.hp).toBe(9);
    expect(result.uses[0]?.remaining).toBe(1);
  });
  it('criticals apply only to the individual natural-twenty hit', () => {
    const { content, combat, uses } = setup(2777441841);
    const result = value(useContentMultiAttack(content, combat, uses, command));
    expect(result.attacks.map((hit) => [hit.naturalRoll, hit.critical, hit.damage])).toEqual([[20, true, 4], [13, false, 3]]);
    expect(result.combat.encounter.combatants[5]?.hp).toBe(5);
  });
  it.each(['enemy-2', 'ally-2'])('stops on falling %s without more rolls or retargeting', (targetId) => {
    const { content, combat, uses } = setup(1, [{ type: 'damage', amount: 20 }, { type: 'damage', amount: 20 }]);
    const result = value(useContentMultiAttack(content, combat, uses, { ...command, targetId }));
    expect(result.attacks).toHaveLength(1);
    expect(result.combat.random.value).toBe(270369);
    expect(result.combat.encounter.combatants.find((actor) => actor.id === targetId)).toMatchObject({
      hp: 0, status: targetId === 'ally-2' ? 'downed' : 'dead',
    });
    expect(result.combat.encounter.combatants[4]?.hp).toBe(12);
    expect(result.uses[0]?.remaining).toBe(1);
  });
  it('ticks conditions once per owner turn, not per hit, including prone modifiers', () => {
    let { content, combat, uses } = setup();
    combat = value(inflictCondition(combat, 'ally-1', { type: 'poisoned', turns: 2, damage: 2 }));
    combat = value(inflictCondition(combat, 'ally-1', { type: 'prone', turns: 2 }));
    const result = value(useContentMultiAttack(content, combat, uses, { ...command, defense: 10 }));
    expect(result.attacks.map((hit) => hit.total)).toEqual([10, 10]);
    expect(result.combat.conditions).toEqual(combat.conditions);
    expect(result.combat.encounter.combatants[0]?.hp).toBe(20);
    let state = value(endCombatTurn(result.combat));
    expect(state.conditions.map((effect) => effect.turns)).toEqual([2, 2]);
    for (let i = 0; i < 20; i++) {
      state = value(beginCombatTurn(state));
      if (state.turn?.actorId === 'ally-1') break;
      state = value(endCombatTurn(state));
    }
    expect(state.turn?.actorId).toBe('ally-1');
    expect(state.encounter.combatants[0]?.hp).toBe(18);
    state = value(endCombatTurn(state));
    expect(state.conditions.map((effect) => effect.turns)).toEqual([1, 1]);
  });
  it('matches the old single-hit API for a one-effect skill and leaves unlimited uses unlimited', () => {
    const { content, combat } = setup(1, [{ type: 'damage', amount: 3 }]);
    const uses = value(createAbilityUses(combat.encounter));
    const multi = value(useContentMultiAttack(content, combat, uses, command));
    const single = value(useContentAttack(content, combat, uses, command));
    expect(multi).toEqual({ combat: single.combat, uses: single.uses, attacks: [single.attack] });
    expect(multi.uses.every((entry) => entry.remaining === null)).toBe(true);
  });
  it('rejects mixed effects and unsafe later damage even when the first hit would kill', () => {
    for (const second of [{ type: 'heal' as const, amount: 2 }, { type: 'damage' as const, amount: Number.MAX_SAFE_INTEGER }]) {
      const { content, combat, uses } = setup(1, [{ type: 'damage', amount: 20 }, second]);
      const before = JSON.stringify({ combat, uses });
      expect(useContentMultiAttack(content, combat, uses, command).ok).toBe(false);
      expect(JSON.stringify({ combat, uses })).toBe(before);
    }
  });
  it('rejects unknown fields, skills, targets, absent/used turns, stun and exhaustion without spending', () => {
    const { content, combat, uses } = setup();
    const before = JSON.stringify({ combat, uses });
    const extra = { ...command, hits: 99 };
    expect(useContentMultiAttack(content, combat, uses, extra).ok).toBe(false);
    expect(useContentMultiAttack(content, combat, uses, { ...command, abilityId: 'missing' }).ok).toBe(false);
    expect(useContentMultiAttack(content, combat, uses, { ...command, targetId: 'missing' }).ok).toBe(false);
    expect(useContentMultiAttack(content, { ...combat, turn: null }, uses, command).ok).toBe(false);
    expect(useContentMultiAttack(content, { ...combat, turn: { actorId: 'ally-1', acted: true } }, uses, command).ok).toBe(false);
    const stunned = value(inflictCondition(combat, 'ally-1', { type: 'stunned', turns: 1 }));
    expect(useContentMultiAttack(content, stunned, uses, command)).toMatchObject({ ok: false, error: { code: 'incapacitated' } });
    const exhausted = uses.map((entry) => ({ ...entry, remaining: entry.maxUses === null ? null : 0 }));
    expect(useContentMultiAttack(content, combat, exhausted, command)).toMatchObject({ ok: false, error: { code: 'uses-exhausted' } });
    expect(JSON.stringify({ combat, uses })).toBe(before);
  });
});
