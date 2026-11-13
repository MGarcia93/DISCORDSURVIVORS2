import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import {
  loadContent, createEncounter, createRandomState, createConditionCombat, createAbilityUses,
  beginCombatTurn, endCombatTurn, chooseEnemyAbility, chooseEnemyAction,
  exportCombatSnapshot, importCombatSnapshot, useContentAttack, useContentHeal,
} from '../src/index.js';
import { drawTicket } from '../src/combat/chooseEnemyAbility.js';
import type { ConditionResult, EnemyTargetPolicy } from '../src/index.js';

function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function die(state: number): { roll: number; state: number } {
  let next = state;
  do {
    next ^= next << 13;
    next ^= next >>> 17;
    next ^= next << 5;
    next >>>= 0;
  } while (next > 4294967280);
  return { roll: ((next - 1) % 20) + 1, state: next };
}
/** Independent restatement of the documented sampler, not a call into the implementation. */
function ticket(bound: number, state: number): { index: number; state: number } {
  let range = 20;
  let digits = 1;
  while (range < bound) {
    range *= 20;
    digits += 1;
  }
  const limit = Math.floor(range / bound) * bound;
  let current = state;
  for (;;) {
    let sample = 0;
    for (let i = 0; i < digits; i++) {
      const rolled = die(current);
      sample = sample * 20 + rolled.roll - 1;
      current = rolled.state;
    }
    if (sample < limit) return { index: sample % bound, state: current };
  }
}
const rule = (target: EnemyTargetPolicy, rating = 5, abilityId = 'test-heal') => ({
  abilityId, rating, condition: { type: 'always' }, target,
});
function source(ai: unknown) {
  const input = structuredClone(prototype);
  return { ...input, actors: input.actors.map((actor, i) => i === 1
    ? { ...actor, abilityIds: ['test-strike', 'test-heal'], ai } : actor) };
}
function setup(ai: unknown = [rule({ type: 'self' })], seed = 1) {
  const content = value(loadContent(JSON.stringify(source(ai))));
  const encounter = value(createEncounter(content, 'test-4v2'));
  let combat = value(createConditionCombat(encounter, value(createRandomState(seed))));
  do {
    combat = value(beginCombatTurn(combat));
    if (combat.turn?.actorId === 'enemy-1') break;
    combat = value(endCombatTurn(combat));
  } while (true);
  return { content, combat, uses: value(createAbilityUses(encounter)) };
}

describe('data-driven enemy targets', () => {
  it('selects self without target RNG, spending or action mutation; existing healing executes it', () => {
    const { content, combat, uses } = setup();
    combat.encounter.combatants[4]!.hp = 4;
    const before = JSON.stringify({ content, combat, uses });
    const choice = value(chooseEnemyAction(content, combat, uses));
    expect(choice).toEqual({ abilityId: 'test-heal', targetId: 'enemy-1', random: { algorithm: 'xorshift32-v1', value: 270369 } });
    expect(JSON.stringify({ content, combat, uses })).toBe(before);
    if (choice.abilityId === null) throw new Error('Expected a choice');
    const healed = value(useContentHeal(content, { ...combat, random: choice.random }, uses,
      { abilityId: choice.abilityId, targetId: choice.targetId }));
    expect(healed.healed).toBe(2);
    expect(healed.combat.turn?.acted).toBe(true);
    expect(healed.combat.random).toEqual(choice.random);
  });
  it('chooses an opposing living combatant with seeded target RNG, ignoring positions', () => {
    const { content, combat, uses } = setup([rule({ type: 'random-opponent' }, 5, 'test-strike')]);
    expect(value(chooseEnemyAction(content, combat, uses))).toEqual({
      abilityId: 'test-strike', targetId: 'ally-1', random: { algorithm: 'xorshift32-v1', value: 67634689 },
    });
    const seen = new Set<string | null>();
    for (let seed = 1; seed <= 100; seed++) {
      seen.add(value(chooseEnemyAction(content, { ...combat, random: value(createRandomState(seed)) }, uses)).targetId);
    }
    expect([...seen].sort()).toEqual(['ally-1', 'ally-2', 'ally-3', 'ally-4']);
  });
  it('excludes downed/dead opponents and uses no extra target draw for a sole candidate', () => {
    const { content, combat, uses } = setup([rule({ type: 'random-opponent' })]);
    for (let i = 0; i < 3; i++) {
      Object.assign(combat.encounter.combatants[i]!, { hp: 0, status: i === 0 ? 'dead' : 'downed' });
    }
    const choice = value(chooseEnemyAction(content, combat, uses));
    expect(choice.targetId).toBe('ally-4');
    expect(choice.random.value).toBe(270369);
  });
  it('picks wounded companion by HP fraction, not raw HP; excludes self and opponents', () => {
    const { content, combat, uses } = setup([rule({ type: 'wounded-companion' })]);
    combat.encounter.combatants[0]!.hp = 1;
    combat.encounter.combatants[4]!.hp = 1;
    Object.assign(combat.encounter.combatants[5]!, { hp: 8, maxHp: 100 });
    expect(value(chooseEnemyAction(content, combat, uses)).targetId).toBe('enemy-2');
    combat.encounter.combatants.push({ ...combat.encounter.combatants[5]!, id: 'enemy-3', hp: 4, maxHp: 10 });
    expect(value(chooseEnemyAction(content, combat, uses)).targetId).toBe('enemy-2');
    combat.encounter.combatants[6]!.hp = 0;
    combat.encounter.combatants[6]!.status = 'dead';
    expect(value(chooseEnemyAction(content, combat, uses)).targetId).toBe('enemy-2');
  });
  it('breaks equal HP fractions by encounter order, without target RNG', () => {
    const { content, combat, uses } = setup([rule({ type: 'wounded-companion' })]);
    combat.encounter.combatants[5]!.hp = 6;
    combat.encounter.combatants.push({ ...combat.encounter.combatants[5]!, id: 'enemy-3', hp: 5, maxHp: 10 });
    expect(combat.encounter.combatants[5]!.hp / combat.encounter.combatants[5]!.maxHp).toBe(0.5);
    const choice = value(chooseEnemyAction(content, combat, uses));
    expect(choice.targetId).toBe('enemy-2');
    expect(choice.random.value).toBe(270369);
  });
  it('filters unavailable targets before rating, including full-health or dead companions', () => {
    const { content, combat, uses } = setup([rule({ type: 'wounded-companion' }, 9), rule({ type: 'self' }, 1)]);
    expect(value(chooseEnemyAction(content, combat, uses)).targetId).toBe('enemy-1');
    Object.assign(combat.encounter.combatants[5]!, { hp: 0, status: 'downed' });
    expect(value(chooseEnemyAction(content, combat, uses)).targetId).toBe('enemy-1');
  });
  it('keeps the chosen rule identity when duplicate ability IDs have different targets', () => {
    for (const [seed, expected] of [[4071982377, 'enemy-1'], [3738612901, 'enemy-2']] as const) {
      const { content, combat, uses } = setup([rule({ type: 'self' }), rule({ type: 'wounded-companion' })], seed);
      combat.encounter.combatants[5]!.hp = 1;
      expect(value(chooseEnemyAction(content, combat, uses)).targetId).toBe(expected);
    }
  });
  it('returns no action and unchanged RNG if all targets are unavailable', () => {
    const { content, combat, uses } = setup([rule({ type: 'wounded-companion' })]);
    expect(value(chooseEnemyAction(content, combat, uses))).toEqual({ abilityId: null, targetId: null, random: combat.random });
  });
  it('preserves selection and exact targets after snapshot restoration', () => {
    const { content, combat, uses } = setup([rule({ type: 'random-opponent' })]);
    const restored = value(importCombatSnapshot(value(exportCombatSnapshot(content, combat, uses))));
    expect(chooseEnemyAction(restored.content, restored.combat, restored.uses))
      .toEqual(chooseEnemyAction(content, combat, uses));
    expect(Object.isFrozen(restored.content.actors[1]!.ai![0])).toBe(true);
    expect(Object.isFrozen(restored.content.actors[1]!.ai![0]!.target)).toBe(true);
  });
  it('keeps legacy profiles/output valid but refuses to guess their targets', () => {
    const legacy = { abilityId: 'test-strike', rating: 5, condition: { type: 'always' } };
    const { content, combat, uses } = setup([legacy]);
    expect(value(chooseEnemyAbility(content, combat, uses))).toEqual({
      abilityId: 'test-strike', random: { algorithm: 'xorshift32-v1', value: 270369 },
    });
    expect(Object.hasOwn(content.actors[1]!.ai![0]!, 'target')).toBe(false);
    const before = JSON.stringify({ content, combat, uses });
    expect(chooseEnemyAction(content, combat, uses)).toMatchObject({ ok: false, error: { code: 'missing-target-policy' } });
    expect(JSON.stringify({ content, combat, uses })).toBe(before);
  });
  it('draws the ability before the target and matches an independent sampler oracle', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { content, combat, uses } = setup([rule({ type: 'random-opponent' }, 5, 'test-strike')], seed);
      const ability = ticket(3, seed);
      const opponents = combat.encounter.combatants.filter((actor) => actor.side === 'ally' && actor.status === 'alive');
      const target = ticket(opponents.length, ability.state);
      expect(value(chooseEnemyAction(content, combat, uses))).toEqual({
        abilityId: 'test-strike',
        targetId: opponents[target.index]!.id,
        random: { algorithm: 'xorshift32-v1', value: target.state },
      });
    }
  });
  it('refuses an unusable ticket bound instead of looping forever', () => {
    for (const bound of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(drawTicket(bound, value(createRandomState(1)))).toMatchObject({ ok: false, error: { code: 'invalid-ai' } });
    }
  });
  it('reports the offending policy field for malformed targets', () => {
    for (const [target, path] of [
      [null, 'actors[1].ai[0].target'],
      [{}, 'actors[1].ai[0].target.type'],
      [{ type: 'weakest-opponent' }, 'actors[1].ai[0].target.type'],
      [{ type: 'self', extra: true }, 'actors[1].ai[0].target.extra'],
    ] as const) {
      const input = source([rule({ type: 'self' })]);
      input.actors[1] = { ...input.actors[1]!, ai: [{ abilityId: 'test-strike', rating: 5, condition: { type: 'always' }, target }] };
      expect(loadContent(JSON.stringify(input))).toMatchObject({ ok: false, error: { code: 'invalid-content', path } });
    }
  });
  it('rejects a missing policy even when that rule is currently unavailable', () => {
    const { content, combat, uses } = setup([
      rule({ type: 'self' }, 1),
      { abilityId: 'test-heal', rating: 9, condition: { type: 'hp', min: 0, max: 0 } },
    ]);
    expect(chooseEnemyAction(content, combat, uses)).toMatchObject({
      ok: false, error: { code: 'missing-target-policy', path: 'ai[1].target' },
    });
  });
  it('returns ids the existing attack and heal adapters accept', () => {
    const attack = setup([rule({ type: 'random-opponent' }, 5, 'test-strike')]);
    const order = value(chooseEnemyAction(attack.content, attack.combat, attack.uses));
    if (order.abilityId === null) throw new Error('Expected an action');
    const attacked = value(useContentAttack(attack.content, { ...attack.combat, random: order.random }, attack.uses,
      { abilityId: order.abilityId, targetId: order.targetId, attackBonus: 3, defense: 12 }));
    expect(attacked.combat.turn?.acted).toBe(true);
    const heal = setup([rule({ type: 'self' }, 5, 'test-heal')]);
    heal.combat.encounter.combatants[4]!.hp = 4;
    const healOrder = value(chooseEnemyAction(heal.content, heal.combat, heal.uses));
    if (healOrder.abilityId === null) throw new Error('Expected an action');
    const healed = value(useContentHeal(heal.content, { ...heal.combat, random: healOrder.random }, heal.uses,
      { abilityId: healOrder.abilityId, targetId: healOrder.targetId }));
    expect([healed.healed, healed.combat.turn?.acted, healed.combat.encounter.combatants[4]!.hp]).toEqual([2, true, 6]);
  });
  it.each([
    null, 0, '', 'self', 'random-opponent', 'wounded-companion', [null],
    { type: 'weakest-opponent' }, { type: 'self', extra: true }, {}, { type: null },
  ].map((target) => [target]))('rejects invalid policy %j', (target) => {
    const input = source([rule({ type: 'self' })]);
    const ai = [{ abilityId: 'test-heal', rating: 5, condition: { type: 'always' }, target }];
    expect(loadContent(JSON.stringify({ ...input, actors: input.actors.map((actor, i) => i === 1 ? { ...actor, ai } : actor) })).ok)
      .toBe(false);
  });
});
