import { describe, expect, it } from 'vitest';
import data from '../data/prototype/console.json' with { type: 'json' };
import { loadContent, previewTurns, beginCombatTurn, endCombatTurn, useContentAbility, inflictCondition,
  exportCombatSnapshot, importCombatSnapshot } from '../src/index.js';
import type { ConditionResult } from '../src/index.js';
import { createBattle, openBattle, performBattleAction } from '../src/presentation/battleSession.js';
import type { BattleCommand } from '../src/presentation/battleSession.js';

function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
const content = () => value(loadContent(JSON.stringify(data)));
describe('browser-safe battle session', () => {
  it('opens a seeded four-versus-two player turn with a pure ten-turn forecast', () => {
    const view = value(createBattle(content(), 'test-4v2', 2));
    const before = JSON.stringify(view);
    expect(view.phase).toBe('player');
    expect(view.snapshot.combat.turn).toEqual({ actorId: 'ally-1', acted: false });
    expect(view.snapshot.combat.encounter.combatants).toHaveLength(6);
    expect(value(previewTurns(view.snapshot.combat.timeline))).toHaveLength(10);
    expect(JSON.stringify(view)).toBe(before);
  });
  it('matches a direct domain attack, action charge and next turn without changing its input', () => {
    const view = value(createBattle(content(), 'test-4v2', 2));
    const before = JSON.stringify(view);
    const command = { abilityId: 'test-strike', targetId: 'enemy-1' };
    const manual = value(useContentAbility(view.snapshot.content, view.snapshot.combat, view.snapshot.uses, command));
    const expected = value(beginCombatTurn(value(endCombatTurn(manual.combat))));
    const next = value(performBattleAction(view, { type: 'ability', ...command }));
    expect(next.snapshot.combat).toEqual(expected);
    expect(next.snapshot.uses).toEqual(manual.uses);
    expect(next.events.join('\n')).toContain('ally-1 uses test-strike on enemy-1');
    expect(JSON.stringify(view)).toBe(before);
  });
  it('rejects invalid targets, missing skills and malformed commands without touching the turn', () => {
    const view = value(createBattle(content(), 'test-4v2', 2)), before = JSON.stringify(view);
    expect(performBattleAction(view, { type: 'ability', abilityId: 'test-strike', targetId: 'missing' }).ok).toBe(false);
    expect(performBattleAction(view, { type: 'ability', abilityId: 'missing', targetId: 'enemy-1' }).ok).toBe(false);
    expect(performBattleAction(view, { type: 'rescue', targetId: 'ally-1' }).ok).toBe(false);
    expect(JSON.stringify(view)).toBe(before);
  });
  it('rejects malformed runtime commands atomically, including unexpected pass fields', () => {
    const view = value(createBattle(content(), 'test-4v2', 2));
    const before = JSON.stringify(view);
    const commands: unknown[] = [null, {}, { type: 'pass', targetId: 'enemy-1' },
      { type: 'ability', abilityId: 'missing', targetId: 'enemy-1' },
      { type: 'ability', abilityId: 'test-strike', targetId: 'missing' },
      { type: 'rescue', targetId: 'enemy-1' }, { type: 'rescue', targetId: 'ally-2' }];
    for (const command of commands) {
      expect(performBattleAction(view, command as BattleCommand).ok).toBe(false);
      expect(JSON.stringify(view)).toBe(before);
    }
  });
  it('automatically resolves enemy turns after the four player turns', () => {
    let view = value(createBattle(content(), 'test-4v2', 2));
    for (let i = 0; i < 4; i++) view = value(performBattleAction(view, { type: 'pass' }));
    expect(view.snapshot.combat.turn?.actorId).toBe('ally-1');
    expect(view.events.join('\n')).toContain('enemy-1 uses test-strike');
    expect(view.events.join('\n')).toContain('enemy-2 uses test-strike');
  });
  it('heals and rescues through the same domain rules, never healing a downed ally', () => {
    const view = value(createBattle(content(), 'test-4v2', 2));
    view.snapshot.combat.encounter.combatants[1]!.hp = 10;
    const healed = value(performBattleAction(view, { type: 'ability', abilityId: 'test-heal', targetId: 'ally-2' }));
    expect(healed.snapshot.combat.encounter.combatants[1]!.hp).toBe(12);
    Object.assign(view.snapshot.combat.encounter.combatants[1]!, { hp: 0, status: 'downed' });
    expect(performBattleAction(view, { type: 'ability', abilityId: 'test-heal', targetId: 'ally-2' }).ok).toBe(false);
    const rescued = value(performBattleAction(view, { type: 'rescue', targetId: 'ally-2' }));
    expect(rescued.snapshot.combat.encounter.combatants[1]!.hp).toBe(5);
    expect(rescued.snapshot.combat.rescuedBy).toEqual(['ally-1']);
  });
  it('preserves active-turn poison/conditions on snapshot re-entry and counts blocked turns', () => {
    const view = value(createBattle(content(), 'test-4v2', 2));
    const poisoned = inflictCondition(view.snapshot.combat, 'ally-2', { type: 'poisoned', turns: 2, damage: 2 });
    const stunned = value(inflictCondition(value(poisoned), 'ally-2', { type: 'stunned', turns: 1 }));
    const next = value(performBattleAction({ ...view, snapshot: { ...view.snapshot, combat: stunned } }, { type: 'pass' }));
    expect(next.snapshot.combat.turn?.actorId).toBe('ally-3');
    expect(next.snapshot.combat.encounter.combatants[1]!.hp).toBe(18);
    const restored = value(importCombatSnapshot(value(exportCombatSnapshot(next.snapshot.content, next.snapshot.combat, next.snapshot.uses))));
    expect(openBattle(restored).snapshot).toEqual(restored);
  });
  it('finishes victory and defeat once, closes downed allies and disables later actions', () => {
    const view = value(createBattle(content(), 'test-4v2', 2));
    for (const actor of view.snapshot.combat.encounter.combatants.filter((actor) => actor.side === 'enemy')) {
      Object.assign(actor, { hp: 0, status: 'dead' });
    }
    Object.assign(view.snapshot.combat.encounter.combatants[1]!, { hp: 0, status: 'downed' });
    const closed = openBattle(view.snapshot);
    expect(closed.phase).toBe('finished');
    expect(closed.outcome).toBe('victory');
    expect(closed.snapshot.combat.encounter.combatants[1]!.status).toBe('dead');
    expect(closed.events.filter((event) => event === 'Outcome: victory')).toHaveLength(1);
    expect(performBattleAction(closed, { type: 'pass' }).ok).toBe(false);
    expect(exportCombatSnapshot(closed.snapshot.content, closed.snapshot.combat, closed.snapshot.uses).ok).toBe(true);
    const lost = value(createBattle(content(), 'test-4v2', 2));
    for (const actor of lost.snapshot.combat.encounter.combatants.filter((actor) => actor.side === 'ally')) {
      Object.assign(actor, { hp: 0, status: 'downed' });
    }
    expect(openBattle(lost.snapshot).outcome).toBe('defeat');
  });
  it('preserves a blocked enemy turn instead of inventing a fallback attack', () => {
    const raw = structuredClone(data);
    const withoutAI = { ...raw, actors: raw.actors.map(({ ai: _ai, ...actor }) => actor) };
    let view = value(createBattle(value(loadContent(JSON.stringify(withoutAI))), 'test-4v2', 2));
    for (let i = 0; i < 4; i++) view = value(performBattleAction(view, { type: 'pass' }));
    expect(view.phase).toBe('blocked');
    expect(view.error).toContain('missing-ai-profile');
    expect(view.snapshot.combat.turn).toEqual({ actorId: 'enemy-1', acted: false });
  });
});
