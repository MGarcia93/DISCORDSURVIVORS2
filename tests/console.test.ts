import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import {
  loadContent, createEncounter, createRandomState, createConditionCombat, createAbilityUses,
  beginCombatTurn, endCombatTurn, inflictCondition, useContentAttack,
  exportCombatSnapshot, importCombatSnapshot,
} from '../src/index.js';
import type { CombatSnapshot, ConditionResult } from '../src/index.js';
import { runCombatConsole } from '../src/console/runCombatConsole.js';

function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function initial() {
  const data = { ...prototype, actors: prototype.actors.map((actor, i) => i === 1 ? {
    ...actor, ai: [{ abilityId: 'test-strike', rating: 5, condition: { type: 'always' }, target: { type: 'random-opponent' } }],
  } : actor) };
  const content = value(loadContent(JSON.stringify(data)));
  const encounter = value(createEncounter(content, 'test-4v2'));
  return { schemaVersion: 1 as const, content, combat: value(createConditionCombat(encounter, value(createRandomState(2)))),
    uses: value(createAbilityUses(encounter)) };
}
async function session(snapshot: CombatSnapshot, commands: string[]) {
  const output: string[] = [];
  const pending = [...commands];
  const result = await runCombatConsole(snapshot, {
    readLine: async () => pending.shift(), writeLine: (line) => output.push(line),
  });
  return { ...result, output };
}

describe('console combat loop', () => {
  it('shows state, available skills and ten upcoming turns, then pauses on EOF without acting', async () => {
    const input = initial();
    const before = JSON.stringify(input);
    const result = await session(input, []);
    expect(result.outcome).toBe('paused');
    expect(result.snapshot.combat.turn).toEqual({ actorId: 'ally-1', acted: false });
    expect(result.snapshot.combat.random).toEqual(input.combat.random);
    expect(result.output.some((line) => line.startsWith('Next 10: ') && line.split(' -> ').length === 10)).toBe(true);
    expect(result.output.join('\n')).toContain('test-strike');
    expect(result.output.join('\n')).toContain('ally-1 20/20 alive');
    expect(JSON.stringify(input)).toBe(before);
  });
  it('rejects malformed or illegal commands on the same turn without spending or rolling', async () => {
    const input = initial();
    const control = await session(input, ['quit']);
    const result = await session(input, ['use test-strike missing', 'use nope enemy-1', 'use test-strike', 'pass extra', 'nonsense', 'quit']);
    expect(result.snapshot).toEqual(control.snapshot);
    expect(result.output.filter((line) => line.startsWith('Error: '))).toHaveLength(5);
  });
  it('runs enemy turns automatically and returns to the next player prompt', async () => {
    const result = await session(initial(), ['pass', 'pass', 'pass', 'pass', 'quit']);
    expect(result.output.join('\n')).toContain('enemy-1 uses test-strike');
    expect(result.output.join('\n')).toContain('enemy-2 uses test-strike');
    expect(result.snapshot.combat.turn?.actorId).toBe('ally-1');
    expect(result.snapshot.combat.random.value).not.toBe(2);
  });
  it('uses the data-backed action APIs for player attacks and recalculates the forecast', async () => {
    const input = initial();
    const started = value(beginCombatTurn(input.combat));
    const attacked = value(useContentAttack(input.content, started, input.uses, {
      abilityId: 'test-strike', targetId: 'enemy-1', attackBonus: 3, defense: 11,
    }));
    const expected = value(beginCombatTurn(value(endCombatTurn(attacked.combat))));
    const result = await session(input, ['use test-strike enemy-1', 'quit']);
    expect(result.snapshot.combat).toEqual(expected);
    expect(result.snapshot.uses).toEqual(attacked.uses);
    expect(result.output.join('\n')).toContain('ally-1 uses test-strike on enemy-1');
    expect(result.output.filter((line) => line.startsWith('Next 10: ')).length).toBeGreaterThanOrEqual(2);
  });
  it('supports healing and rescue through existing APIs without reviving via healing', async () => {
    const input = initial();
    Object.assign(input.combat.encounter.combatants[1]!, { hp: 0, status: 'downed' });
    input.combat = value(beginCombatTurn(input.combat));
    const result = await session(input, ['use test-heal ally-2', 'rescue ally-2', 'quit']);
    expect(result.output.join('\n')).toContain('Error: invalid-target');
    expect(result.output.join('\n')).toContain('ally-1 rescues ally-2');
    expect(result.snapshot.combat.encounter.combatants[1]!.hp).toBe(5);
    expect(result.snapshot.combat.rescuedBy).toContain('ally-1');
  });
  it('counts stunned turns, ticks poison once and never prompts for an incapacitated actor', async () => {
    const input = initial();
    input.combat = value(inflictCondition(input.combat, 'ally-1', { type: 'poisoned', turns: 1, damage: 2 }));
    input.combat = value(inflictCondition(input.combat, 'ally-1', { type: 'stunned', turns: 1 }));
    const result = await session(input, ['quit']);
    expect(result.snapshot.combat.encounter.combatants[0]!.hp).toBe(18);
    expect(result.snapshot.combat.turn?.actorId).toBe('ally-2');
    expect(result.snapshot.combat.conditions.filter((condition) => condition.actorId === 'ally-1')).toEqual([]);
    expect(result.output.join('\n')).toContain('ally-1 cannot act');
  });
  it('finishes combat after lethal start-of-turn poison and permanently closes downed allies', async () => {
    const input = initial();
    for (const actor of input.combat.encounter.combatants.slice(1, 4)) Object.assign(actor, { hp: 0, status: 'downed' });
    input.combat = value(inflictCondition(input.combat, 'ally-1', { type: 'poisoned', turns: 1, damage: 20 }));
    const result = await session(input, []);
    expect(result.outcome).toBe('defeat');
    expect(result.snapshot.combat.turn).toBeNull();
    expect(result.snapshot.combat.encounter.combatants.slice(0, 4).every((actor) => actor.status === 'dead')).toBe(true);
    expect(result.output.filter((line) => line === 'Outcome: defeat')).toHaveLength(1);
    expect(exportCombatSnapshot(result.snapshot.content, result.snapshot.combat, result.snapshot.uses).ok).toBe(true);
  });
  it('closes an already terminal combat once without scheduling or consuming commands', async () => {
    const input = initial();
    for (const actor of input.combat.encounter.combatants.slice(4)) Object.assign(actor, { hp: 0, status: 'dead' });
    Object.assign(input.combat.encounter.combatants[1]!, { hp: 0, status: 'downed' });
    const result = await session(input, ['quit']);
    expect(result.outcome).toBe('victory');
    expect(result.snapshot.combat.encounter.combatants[1]!.status).toBe('dead');
    expect(result.snapshot.combat.random).toEqual(input.combat.random);
    expect(result.output.filter((line) => line === 'Outcome: victory')).toHaveLength(1);
  });
  it('stops on enemy configuration errors without silently spending or skipping its turn', async () => {
    const input = initial();
    const content = value(loadContent(JSON.stringify(prototype)));
    const result = await session({ ...input, content }, ['pass', 'pass', 'pass', 'pass']);
    expect(result.outcome).toBe('blocked');
    expect(result.snapshot.combat.turn).toEqual({ actorId: 'enemy-1', acted: false });
    expect(result.snapshot.combat.random).toEqual(input.combat.random);
    expect(result.output.join('\n')).toContain('missing-ai-profile');
  });
  it('help/status/preview do not change state and restored open turns do not tick twice', async () => {
    const input = initial();
    input.combat = value(inflictCondition(input.combat, 'ally-1', { type: 'poisoned', turns: 2, damage: 2 }));
    const paused = await session(input, ['quit']);
    const restored = value(importCombatSnapshot(value(exportCombatSnapshot(paused.snapshot.content, paused.snapshot.combat, paused.snapshot.uses))));
    const resumed = await session(restored, ['help', 'status', 'preview', 'quit']);
    expect(resumed.snapshot).toEqual(restored);
    expect(resumed.snapshot.combat.encounter.combatants[0]!.hp).toBe(18);
    expect(resumed.output.join('\n')).toContain('use <ability-id> <target-id>');
  });
  it('continues identically after pausing and importing between player actions', async () => {
    const input = initial();
    const commands = ['use test-strike enemy-1', 'pass', 'use test-heal ally-1', 'pass', 'pass'];
    const uninterrupted = await session(input, [...commands, 'quit']);
    const paused = await session(input, [...commands.slice(0, 2), 'quit']);
    const restored = value(importCombatSnapshot(value(exportCombatSnapshot(
      paused.snapshot.content, paused.snapshot.combat, paused.snapshot.uses,
    ))));
    const resumed = await session(restored, [...commands.slice(2), 'quit']);
    expect(resumed.snapshot).toEqual(uninterrupted.snapshot);
    expect(resumed.outcome).toBe(uninterrupted.outcome);
  });
  it('does not replay poison or attack for an imported already-used turn', async () => {
    const input = initial();
    const poisoned = value(inflictCondition(input.combat, 'ally-1', { type: 'poisoned', turns: 2, damage: 2 }));
    const started = value(beginCombatTurn(poisoned));
    const acted = value(useContentAttack(input.content, started, input.uses, {
      abilityId: 'test-strike', targetId: 'enemy-1', attackBonus: 3, defense: 11,
    }));
    const restored = value(importCombatSnapshot(value(exportCombatSnapshot(input.content, acted.combat, acted.uses))));
    const expected = value(beginCombatTurn(value(endCombatTurn(acted.combat))));
    const resumed = await session(restored, ['quit']);
    expect(resumed.snapshot.combat).toEqual(expected);
    expect(resumed.snapshot.uses).toEqual(acted.uses);
    expect(resumed.snapshot.combat.encounter.combatants[0]!.hp).toBe(18);
    expect(resumed.output.some((line) => line.includes(' uses '))).toBe(false);
  });
});
