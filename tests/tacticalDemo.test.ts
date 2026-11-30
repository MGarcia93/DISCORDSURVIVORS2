import { describe, expect, it } from 'vitest';
import { createDemoSession, DEMO_AI_PROFILE } from '../src/tactical/demo.js';
import { beginTacticalTurn, endTacticalTurn } from '../src/combat/tacticalTurn.js';
import { takeEnemyTurn } from '../src/combat/planEnemyTurn.js';
import { combatOutcome } from '../src/combat/outcome.js';
import { exportTacticalSession, importTacticalSession } from '../src/combat/tacticalSession.js';
import type { TacticalSession } from '../src/combat/tacticalSession.js';

function value<T>(result: { ok: true; value: T } | { ok: false; error: { message: string } }): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

/** Pass an ally turn; run an enemy turn. No player tactics are simulated here. */
function step(session: TacticalSession): TacticalSession {
  if (session.snapshot.combat.turn) {
    return session.snapshot.combat.turn.actorId.startsWith('hero') || session.snapshot.combat.turn.actorId === 'ranger'
      ? value(endTacticalTurn(session))
      : value(takeEnemyTurn(session, DEMO_AI_PROFILE, session.snapshot.combat.random)).state;
  }
  const started = beginTacticalTurn(session);
  return started.ok ? started.value : session;
}

function play(seed: number): TacticalSession {
  let session = value(createDemoSession(seed));
  for (let turn = 0; turn < 240; turn++) {
    const outcome = value(combatOutcome(session.snapshot.combat.encounter));
    if (outcome.outcome !== 'ongoing') break;
    session = step(session);
  }
  return session;
}

describe('tactical demo scenario', () => {
  it('builds a validated session from content v2 and explicit allowances', () => {
    const session = value(createDemoSession());
    expect(session.snapshot.board.units.map((unit) => unit.id)).toEqual(['hero', 'ranger', 'brute', 'spitter']);
    expect(session.snapshot.board.width).toBe(6);
    expect(session.allowances.hero).toBe(4);
    expect(session.snapshot.combat.timeline.actors.length).toBe(4);
    expect(session.inventory[0]?.quantity).toBe(2);
    expect(session.searches[0]?.found).toBe(false);
  });

  it('starts with the fastest living ally and allocates its own movement', () => {
    const started = value(beginTacticalTurn(value(createDemoSession())));
    expect(started.snapshot.combat.turn?.actorId).toBe('ranger');
    expect(started.snapshot.movement).toEqual({ unitId: 'ranger', allowance: 5, remaining: 5 });
  });

  it('runs enemy turns through the planner and reaches a terminal outcome', () => {
    const finished = play(20261130);
    const outcome = value(combatOutcome(finished.snapshot.combat.encounter));
    expect(['victory', 'defeat']).toContain(outcome.outcome);
    expect(finished.snapshot.combat.turn).toBeNull();
    expect(finished.snapshot.movement).toBeNull();
  });

  it('replays the same battle identically from the same seed', () => {
    const first = play(77);
    const second = play(77);
    expect(JSON.stringify(second.snapshot)).toBe(JSON.stringify(first.snapshot));
    expect(JSON.stringify(second.inventory)).toBe(JSON.stringify(first.inventory));
  });

  it('keeps a mid-battle save and reload byte-identical while a turn is active', () => {
    let session = value(createDemoSession());
    for (let index = 0; index < 6; index++) session = step(session);
    const bytes = value(exportTacticalSession(session));
    const restored = value(importTacticalSession(bytes));
    expect(JSON.stringify(restored.snapshot)).toBe(JSON.stringify(session.snapshot));
    expect(value(exportTacticalSession(restored))).toBe(bytes);
    expect(restored.snapshot.combat.turn?.actorId).toBe(session.snapshot.combat.turn?.actorId);
  });
});
