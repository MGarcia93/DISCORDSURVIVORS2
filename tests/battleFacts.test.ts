import { expect, test } from 'vitest';
import { BattleFacts } from '../src/presentation/battleFacts.js';
import type { ConditionCombat } from '../src/combat/conditionCombat.js';

function state(hp: number, status: 'alive' | 'downed' | 'dead' = 'alive'): ConditionCombat {
  return { encounter: { combatants: [{ id: 'enemy-1', actorId: 'goblin', side: 'enemy', position: 0,
    hp, maxHp: 20, speed: 5, abilityIds: [], status }] },
    conditions: [], random: {} as never, timeline: {} as never, turn: null, rescuedBy: [] } as unknown as ConditionCombat;
}

test('emits actor.bloodied when an actor crosses half health', () => {
  const facts = new BattleFacts();
  facts.delta(state(18), state(9), 'action', 'ally-1');
  expect(facts.result().filter((fact) => fact.type === 'actor.bloodied')).toEqual([
    { type: 'actor.bloodied', actorId: 'enemy-1', cause: 'action', sourceActorId: 'ally-1' },
  ]);
});

test('does not emit actor.bloodied while already below half or staying above it', () => {
  const below = new BattleFacts();
  below.delta(state(9), state(4), 'action', 'ally-1');
  expect(below.result().some((fact) => fact.type === 'actor.bloodied')).toBe(false);
  const above = new BattleFacts();
  above.delta(state(20), state(15), 'action', 'ally-1');
  expect(above.result().some((fact) => fact.type === 'actor.bloodied')).toBe(false);
});

test('carries the defeated definition and last-enemy flag', () => {
  const facts = new BattleFacts();
  facts.delta(state(10), state(0, 'dead'), 'action', 'ally-1');
  expect(facts.result().find((fact) => fact.type === 'actor.defeated')).toMatchObject({
    type: 'actor.defeated', actorId: 'enemy-1', actorDefinitionId: 'goblin', lastEnemy: true,
  });
});
