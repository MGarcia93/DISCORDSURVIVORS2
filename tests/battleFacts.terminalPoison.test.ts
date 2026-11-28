import { expect, test } from 'vitest';
import data from '../data/prototype/console.json' with { type: 'json' };
import { loadContent, createEncounter, createRandomState, createConditionCombat, createAbilityUses,
  contentAbilityLimits, inflictCondition } from '../src/index.js';
import type { CombatSnapshot } from '../src/index.js';
import { openBattle, openBattleWithFacts } from '../src/presentation/battleSession.js';

function value<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
}

test('lethal turn-start poison ends an unacted turn as skipped without changing ordinary defeat', () => {
  const raw = structuredClone(data);
  raw.encounters[0]!.combatants = raw.encounters[0]!.combatants.filter((actor) => actor.side === 'enemy' || actor.id === 'ally-1');
  const content = value(loadContent(JSON.stringify(raw)));
  const encounter = value(createEncounter(content, 'test-4v2'));
  encounter.combatants.find((actor) => actor.id === 'ally-1')!.hp = 1;
  const combat = value(inflictCondition(value(createConditionCombat(encounter, value(createRandomState(2)))),
    'ally-1', { type: 'poisoned', turns: 2, damage: 1 }));
  const snapshot: CombatSnapshot = { schemaVersion: 1, content, combat,
    uses: value(createAbilityUses(encounter, contentAbilityLimits(content))) };
  const standalone = openBattle(snapshot);
  expect(standalone.outcome).toBe('defeat');
  const traced = openBattleWithFacts(snapshot);
  expect(traced.view).toEqual(standalone);
  expect(traced.facts).toContainEqual({ type: 'turn.ended', actorId: 'ally-1', skipped: true });
});
