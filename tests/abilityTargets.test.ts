import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/console.json' with { type: 'json' };
import {
  loadContent, createEncounter, createRandomState, createConditionCombat, createAbilityUses,
  beginCombatTurn, endCombatTurn, useContentAbility,
} from '../src/index.js';
import type { ConditionResult } from '../src/index.js';

function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result.value;
}

/** Fresh battle stopped on ally-1's turn, exactly like the screen and console see it. */
function setup(source: unknown = prototype) {
  const content = value(loadContent(JSON.stringify(source)));
  const encounter = value(createEncounter(content, 'test-4v2'));
  let combat = value(createConditionCombat(encounter, value(createRandomState(2))));
  for (let step = 0; step < 20 && combat.turn?.actorId !== 'ally-1'; step++) {
    combat = value(beginCombatTurn(combat));
    if (combat.turn?.actorId !== 'ally-1') combat = value(endCombatTurn(combat));
  }
  if (combat.turn?.actorId !== 'ally-1') throw new Error('Expected ally-1 turn');
  return { content, combat, uses: value(createAbilityUses(encounter)) };
}

describe('ability target policy', () => {
  it('rejects an attack aimed at the attacker side and keeps the action atomic', () => {
    const { content, combat, uses } = setup();
    const result = useContentAbility(content, combat, uses, { abilityId: 'test-strike', targetId: 'ally-2' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('invalid-target');
    expect(result.error.path).toBe('targetId');
    expect(combat.encounter.combatants.find((actor) => actor.id === 'ally-2')!.hp).toBe(20);
    expect(combat.turn).toEqual({ actorId: 'ally-1', acted: false });
  });

  it('rejects healing an opponent and keeps the uses untouched', () => {
    const { content, combat, uses } = setup();
    const result = useContentAbility(content, combat, uses, { abilityId: 'test-heal', targetId: 'enemy-1' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('invalid-target');
    expect(uses.find((entry) => entry.actorId === 'ally-1' && entry.abilityId === 'test-heal')?.remaining).toBeNull();
    expect(combat.encounter.combatants.find((actor) => actor.id === 'enemy-1')!.hp).toBe(12);
    expect(combat.turn).toEqual({ actorId: 'ally-1', acted: false });
  });

  it('allows healing an ally, including the healer itself', () => {
    const one = setup();
    const wounded = value(useContentAbility(one.content, one.combat, one.uses, { abilityId: 'test-strike', targetId: 'enemy-1' }));
    expect(wounded.kind).toBe('attack');
    const two = setup();
    const healed = value(useContentAbility(two.content, two.combat, two.uses, { abilityId: 'test-heal', targetId: 'ally-1' }));
    expect(healed.kind).toBe('heal');
  });

  it('allows an attack on the opposite side', () => {
    const { content, combat, uses } = setup();
    const result = value(useContentAbility(content, combat, uses, { abilityId: 'test-strike', targetId: 'enemy-1' }));
    expect(result.kind).toBe('attack');
    expect(result.combat.encounter.combatants.find((actor) => actor.id === 'enemy-1')!.hp).toBeLessThan(12);
  });

  it('honours an explicit any policy and a self-only policy', () => {
    const source = structuredClone(prototype);
    source.abilities[0] = { ...source.abilities[0]!, target: 'any' } as typeof source.abilities[number];
    source.abilities[1] = { ...source.abilities[1]!, target: 'self' } as typeof source.abilities[number];
    const anyPolicy = setup(source);
    expect(useContentAbility(anyPolicy.content, anyPolicy.combat, anyPolicy.uses,
      { abilityId: 'test-strike', targetId: 'ally-2' }).ok).toBe(true);
    const selfOnOther = setup(source);
    expect(useContentAbility(selfOnOther.content, selfOnOther.combat, selfOnOther.uses,
      { abilityId: 'test-heal', targetId: 'ally-2' }).ok).toBe(false);
    const selfOnSelf = setup(source);
    expect(useContentAbility(selfOnSelf.content, selfOnSelf.combat, selfOnSelf.uses,
      { abilityId: 'test-heal', targetId: 'ally-1' }).ok).toBe(true);
  });

  it('rejects an unknown policy while loading content', () => {
    const source = structuredClone(prototype);
    source.abilities[0] = { ...source.abilities[0]!, target: 'everyone' } as unknown as typeof source.abilities[number];
    const loaded = loadContent(JSON.stringify(source));
    expect(loaded.ok).toBe(false);
    if (loaded.ok) return;
    expect(loaded.error.path).toBe('abilities[0].target');
  });
});
