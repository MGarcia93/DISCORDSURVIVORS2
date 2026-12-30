import { describe, expect, it } from 'vitest';
import { createDemoSession, DEMO_AI_PROFILE } from '../src/tactical/demo.js';
import {
  openTacticalBattle, performTacticalCommand, projectTacticalSnapshot, type TacticalBattleView,
} from '../src/presentation/tacticalBattleSession.js';
import { createTacticalSession } from '../src/combat/tacticalSession.js';
import { combatOutcome } from '../src/combat/outcome.js';

function value<T>(result: { ok: true; value: T } | { ok: false; error: { message: string } }): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function opened(): TacticalBattleView {
  return openTacticalBattle(value(createDemoSession()), DEMO_AI_PROFILE).view;
}

describe('tactical battle adapter', () => {
  it('opens on the fastest ally and emits the same turn event', () => {
    const traced = openTacticalBattle(value(createDemoSession()), DEMO_AI_PROFILE);
    expect(traced.view.kind).toBe('tactical');
    expect(traced.view.phase).toBe('player');
    expect(traced.view.session.snapshot.combat.turn?.actorId).toBe('ranger');
    expect(traced.facts).toContainEqual({ type: 'turn.started', actorId: 'ranger' });
    expect(traced.view.snapshot).toEqual(projectTacticalSnapshot(traced.view.session));
  });

  it('moves without consuming the action and emits no combat fact', () => {
    const current = opened();
    const before = current.session.snapshot.board.units.find((unit) => unit.id === 'ranger')!.cell;
    const moved = value(performTacticalCommand(current, { type: 'move', to: { x: 2, y: 5 } }, DEMO_AI_PROFILE));
    expect(moved.view.session.snapshot.board.units.find((unit) => unit.id === 'ranger')!.cell).toEqual({ x: 2, y: 5 });
    expect(moved.view.session.snapshot.board.units.find((unit) => unit.id === 'ranger')!.cell).not.toEqual(before);
    expect(moved.view.session.snapshot.combat.turn?.acted).toBe(false);
    expect(moved.facts.some((fact) => fact.type === 'action.resolved')).toBe(false);
    expect(moved.view.events.join(' ')).toContain('moves to');
    expect(moved.view.phase).toBe('player');
  });

  it('resolves an ability with the legacy action and damage facts', () => {
    const current = opened();
    const result = value(performTacticalCommand(current, { type: 'ability', abilityId: 'bow', aim: { x: 5, y: 1 } }, DEMO_AI_PROFILE));
    const action = result.facts.find((fact) => fact.type === 'action.resolved');
    expect(action).toMatchObject({ type: 'action.resolved', actorId: 'ranger' });
    expect(result.view.session.snapshot.combat.turn?.acted).toBe(true);
    const spitter = result.view.session.snapshot.combat.encounter.combatants.find((actor) => actor.id === 'spitter')!;
    if (spitter.hp < spitter.maxHp) expect(result.facts.some((fact) => fact.type === 'damage.applied')).toBe(true);
  });

  it('waits, runs enemy turns and returns to the next player with matching facts', () => {
    const current = opened();
    const result = value(performTacticalCommand(current, { type: 'wait' }, DEMO_AI_PROFILE));
    expect(result.view.phase).toBe('player');
    expect(result.view.session.snapshot.combat.turn?.actorId).toBe('hero');
    expect(result.facts).toContainEqual({ type: 'turn.ended', actorId: 'ranger', skipped: false });
    expect(result.facts.some((fact) => fact.type === 'turn.started' && fact.actorId === 'hero')).toBe(true);
    expect(result.view.snapshot.uses).toEqual(result.view.session.snapshot.uses);
  });

  it('rescues a downed ally during the battle and restores it at 25% HP', () => {
    const raw = JSON.parse(JSON.stringify(value(createDemoSession())));
    const ranger = raw.snapshot.combat.encounter.combatants.find((actor: { id: string }) => actor.id === 'ranger');
    ranger.hp = 0;
    ranger.status = 'downed';
    raw.snapshot.combat.timeline.actors = raw.snapshot.combat.timeline.actors
      .filter((actor: { id: string }) => actor.id !== 'ranger');
    const traced = openTacticalBattle(value(createTacticalSession(raw)), DEMO_AI_PROFILE);
    expect(traced.view.session.snapshot.combat.turn?.actorId).toBe('hero');
    const result = value(performTacticalCommand(traced.view, { type: 'rescue', targetId: 'ranger' }, DEMO_AI_PROFILE));
    const revived = result.view.session.snapshot.combat.encounter.combatants.find((actor) => actor.id === 'ranger')!;
    expect(revived.status).toBe('alive');
    expect(revived.hp).toBe(5);
    expect(result.view.session.snapshot.combat.rescuedBy).toContain('hero');
    expect(result.view.session.snapshot.combat.turn?.acted).toBe(true);
    expect(result.facts).toContainEqual({ type: 'action.resolved', actorId: 'hero',
      action: { kind: 'rescue', targetId: 'ranger' } });
    expect(result.facts).toContainEqual(expect.objectContaining({ type: 'healing.applied', actorId: 'ranger',
      amount: 5, sourceActorId: 'hero' }));
    expect(result.view.events.join(' ')).toContain('hero rescues ranger');
  });

  it('uses a shared potion and emits healing only when it restores HP', () => {
    const current = opened();
    const result = value(performTacticalCommand(current, { type: 'item', potionId: 'potion', targetId: 'ranger' }, DEMO_AI_PROFILE));
    expect(result.view.session.inventory.find((entry) => entry.potionId === 'potion')?.quantity).toBe(1);
    expect(result.view.session.snapshot.combat.turn?.acted).toBe(true);
    expect(result.facts.some((fact) => fact.type === 'healing.applied')).toBe(false); // full HP
  });

  it('cures a condition, consumes the item and emits status.removed', () => {
    const raw = JSON.parse(JSON.stringify(value(createDemoSession())));
    raw.potions.push({ id: 'antidote', healing: 0, cures: ['poisoned'], target: 'ally', range: 1, maxElevationDelta: 1 });
    raw.inventory.push({ potionId: 'antidote', quantity: 1 });
    raw.snapshot.combat.conditions.push({ actorId: 'ranger', type: 'poisoned', turns: 2, damage: 2, fresh: false });
    const traced = openTacticalBattle(value(createTacticalSession(raw)), DEMO_AI_PROFILE);
    expect(traced.view.session.snapshot.combat.conditions).toHaveLength(1);
    const result = value(performTacticalCommand(traced.view, { type: 'item', potionId: 'antidote', targetId: 'ranger' }, DEMO_AI_PROFILE));
    expect(result.view.session.snapshot.combat.conditions).toEqual([]);
    expect(result.view.session.inventory.find((entry) => entry.potionId === 'antidote')?.quantity).toBe(0);
    expect(result.facts).toContainEqual(expect.objectContaining({ type: 'status.removed', actorId: 'ranger',
      cause: 'action', sourceActorId: 'ranger' }));
    expect(result.view.events.join(' ')).toContain('cures poisoned');
  });

  it('rejects commands outside a player turn without mutating the view', () => {
    const current = opened();
    const waiting = value(performTacticalCommand(current, { type: 'wait' }, DEMO_AI_PROFILE)).view;
    const before = JSON.stringify(waiting);
    expect(performTacticalCommand({ ...waiting, phase: 'finished' }, { type: 'wait' }, DEMO_AI_PROFILE)).toMatchObject({ ok: false });
    expect(JSON.stringify(waiting)).toBe(before);
  });

  it('reports a terminal encounter with the legacy completion fact', () => {
    const raw = JSON.parse(JSON.stringify(value(createDemoSession())));
    for (const actor of raw.snapshot.combat.encounter.combatants) {
      if (actor.side === 'enemy') { actor.hp = 0; actor.status = 'dead'; }
    }
    raw.snapshot.combat.timeline.actors = raw.snapshot.combat.timeline.actors
      .filter((actor: { id: string }) => !actor.id.startsWith('brute') && !actor.id.startsWith('spitter'));
    const session = value(createTacticalSession(raw));
    const traced = openTacticalBattle(session, DEMO_AI_PROFILE);
    expect(traced.view.phase).toBe('finished');
    expect(value(combatOutcome(traced.view.session.snapshot.combat.encounter)).outcome).toBe('victory');
    expect(traced.facts).toContainEqual({ type: 'encounter.completed', outcome: 'victory' });
  });
});
