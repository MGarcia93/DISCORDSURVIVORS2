import { expect, it } from 'vitest';
import data from '../data/prototype/console.json' with { type: 'json' };
import { loadContent, inflictCondition } from '../src/index.js';
import type { ConditionResult } from '../src/index.js';
import { createBattle, openBattle, performBattleAction, openBattleWithFacts, performBattleActionWithFacts } from '../src/presentation/battleSession.js';

function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
const initial = () => value(createBattle(value(loadContent(JSON.stringify(data))), 'test-4v2', 2));

it('traces real player resolution and turn boundaries without changing legacy views or inputs', () => {
  const view = initial(), before = JSON.stringify(view);
  const command = { type: 'ability', abilityId: 'test-strike', targetId: 'enemy-1' } as const;
  const traced = value(performBattleActionWithFacts(view, command));
  expect(traced.view).toEqual(value(performBattleAction(view, command)));
  expect(traced.facts.map((fact) => fact.type)).toEqual(['action.resolved', 'damage.applied', 'turn.ended', 'turn.started']);
  expect(traced.facts[0]).toMatchObject({ type: 'action.resolved', actorId: 'ally-1', action: { kind: 'attack', abilityId: 'test-strike', targetId: 'enemy-1', attacks: [{ hit: true, damage: 3 }] } });
  expect(traced.facts[1]).toMatchObject({ type: 'damage.applied', actorId: 'enemy-1', amount: 3, sourceActorId: 'ally-1' });
  expect(JSON.stringify(view)).toBe(before);
  expect(Object.isFrozen(traced.facts[0])).toBe(true);
});

it('traces automatic enemies, pass, poison and stunned skips at actual boundaries without inventing a poison source', () => {
  let view = initial();
  const poisoned = value(inflictCondition(view.snapshot.combat, 'ally-2', { type: 'poisoned', turns: 2, damage: 2 }));
  const stunned = value(inflictCondition(poisoned, 'ally-2', { type: 'stunned', turns: 1 }));
  view = { ...view, snapshot: { ...view.snapshot, combat: stunned } };
  const traced = value(performBattleActionWithFacts(view, { type: 'pass' }));
  expect(traced.view).toEqual(value(performBattleAction(view, { type: 'pass' })));
  expect(traced.facts.filter((fact) => fact.type === 'action.resolved')).toEqual([{ type: 'action.resolved', actorId: 'ally-1', action: { kind: 'pass' } }]);
  expect(traced.facts.find((fact) => fact.type === 'damage.applied')).toEqual({ type: 'damage.applied', actorId: 'ally-2', amount: 2, cause: 'turn-start' });
  expect(traced.facts).toContainEqual({ type: 'turn.ended', actorId: 'ally-2', skipped: true });
  view = traced.view;
  view = value(performBattleAction(view, { type: 'pass' }));
  const auto = value(performBattleActionWithFacts(view, { type: 'pass' }));
  expect(auto.view).toEqual(value(performBattleAction(view, { type: 'pass' })));
  expect(auto.facts.filter((fact) => fact.type === 'action.resolved').map((fact) => fact.actorId)).toEqual(['ally-4', 'enemy-1', 'enemy-2']);
});

it('reports rescue and actual healing, not a fabricated ability or attack', () => {
  const view = initial();
  Object.assign(view.snapshot.combat.encounter.combatants[1]!, { hp: 0, status: 'downed' });
  const rescue = value(performBattleActionWithFacts(view, { type: 'rescue', targetId: 'ally-2' }));
  expect(rescue.view).toEqual(value(performBattleAction(view, { type: 'rescue', targetId: 'ally-2' })));
  expect(rescue.facts[0]).toEqual({ type: 'action.resolved', actorId: 'ally-1', action: { kind: 'rescue', targetId: 'ally-2' } });
  expect(rescue.facts).toContainEqual({ type: 'healing.applied', actorId: 'ally-2', amount: 5, sourceActorId: 'ally-1' });
});

it('records terminal finalization and condition deltas without changing standalone closure', () => {
  const view = initial();
  for (const actor of view.snapshot.combat.encounter.combatants.filter((actor) => actor.side === 'enemy')) Object.assign(actor, { hp: 0, status: 'dead' });
  Object.assign(view.snapshot.combat.encounter.combatants[1]!, { hp: 0, status: 'downed' });
  const result = openBattleWithFacts(view.snapshot);
  expect(result.view).toEqual(openBattle(view.snapshot));
  expect(result.facts).toContainEqual({ type: 'actor.defeated', actorId: 'ally-2', status: 'dead', cause: 'closure' });
  expect(result.facts.at(-1)).toEqual({ type: 'encounter.completed', outcome: 'victory' });
  expect(performBattleActionWithFacts(result.view, { type: 'pass' })).toEqual(performBattleAction(result.view, { type: 'pass' }));
});

it('keeps executed multi-hit metadata separate from actual capped HP loss and boundary-only statuses', () => {
  const raw = structuredClone(data);
  raw.abilities[0]!.effects.push({ type: 'damage', amount: 3 });
  const loaded = value(loadContent(JSON.stringify({ ...raw, abilities: raw.abilities.map((ability, n) => n ? ability : { ...ability, onHit: [{ type: 'prone', turns: 2 }] }) })));
  const view = value(createBattle(loaded, 'test-4v2', 2));
  view.snapshot.combat.encounter.combatants[4]!.hp = 4;
  const command = { type: 'ability', abilityId: 'test-strike', targetId: 'enemy-1' } as const;
  const traced = value(performBattleActionWithFacts(view, command));
  expect(traced.view).toEqual(value(performBattleAction(view, command)));
  const action = traced.facts.find((fact) => fact.type === 'action.resolved');
  expect(action).toMatchObject({ action: { kind: 'multi-attack' } });
  if (action?.type !== 'action.resolved' || !('attacks' in action.action)) throw new Error('Missing executed attacks');
  expect(action.action.attacks.length).toBeGreaterThan(0);
  expect(traced.facts.filter((fact) => fact.type === 'damage.applied')).toEqual([{ type: 'damage.applied', actorId: 'enemy-1', amount: 4, cause: 'action', sourceActorId: 'ally-1' }]);
  expect(traced.facts.filter((fact) => fact.type === 'status.applied')).toHaveLength(1);
  expect(traced.view.snapshot.combat.encounter.combatants[4]!.hp).toBe(0);
});

it('preserves explicit healing metadata, empty re-entry facts, and blocked automatic views', () => {
  const view = initial(); view.snapshot.combat.encounter.combatants[1]!.hp = 19;
  const healed = value(performBattleActionWithFacts(view, { type: 'ability', abilityId: 'test-heal', targetId: 'ally-2' }));
  expect(healed.facts[0]).toMatchObject({ action: { kind: 'heal', healed: 1 } });
  expect(healed.facts).toContainEqual({ type: 'healing.applied', actorId: 'ally-2', amount: 1, sourceActorId: 'ally-1' });
  expect(openBattleWithFacts(healed.view.snapshot)).toEqual({ view: openBattle(healed.view.snapshot), facts: [] });
  const noAI = value(loadContent(JSON.stringify({ ...data, actors: data.actors.map(({ ai: _ai, ...actor }) => actor) })));
  let blocked = value(createBattle(noAI, 'test-4v2', 2));
  for (let n = 0; n < 3; n++) blocked = value(performBattleAction(blocked, { type: 'pass' }));
  const result = value(performBattleActionWithFacts(blocked, { type: 'pass' }));
  expect(result.view).toEqual(value(performBattleAction(blocked, { type: 'pass' })));
  expect(result.view.phase).toBe('blocked');
  expect(result.facts.some((fact) => fact.type === 'encounter.completed')).toBe(false);
  expect(result.facts.filter((fact) => fact.type === 'action.resolved')).toEqual([{ type: 'action.resolved', actorId: 'ally-4', action: { kind: 'pass' } }]);
});
