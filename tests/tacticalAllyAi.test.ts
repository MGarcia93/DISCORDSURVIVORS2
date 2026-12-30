import { describe, expect, it } from 'vitest';
import { createDemoSession, DEMO_AI_PROFILE } from '../src/tactical/demo.js';
import { createTacticalSession } from '../src/combat/tacticalSession.js';
import { openTacticalBattle } from '../src/presentation/tacticalBattleSession.js';
import { chooseAllyCommand } from '../src/balance/tacticalAllyAi.js';

function value<T>(result: { ok: true; value: T } | { ok: false; error: { message: string } }): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('tactical ally AI', () => {
  it('chooses rescue when a downed ally can be lifted before combat closure', () => {
    const raw = JSON.parse(JSON.stringify(value(createDemoSession())));
    const ranger = raw.snapshot.combat.encounter.combatants.find((actor: { id: string }) => actor.id === 'ranger');
    ranger.hp = 0;
    ranger.status = 'downed';
    raw.snapshot.combat.timeline.actors = raw.snapshot.combat.timeline.actors
      .filter((actor: { id: string }) => actor.id !== 'ranger');
    const session = value(createTacticalSession(raw));
    const view = openTacticalBattle(session, DEMO_AI_PROFILE).view;
    expect(view.phase).toBe('player');
    expect(view.session.snapshot.combat.turn?.actorId).toBe('hero');
    const command = chooseAllyCommand(view.session);
    expect(command).toMatchObject({ type: 'rescue', targetId: 'ranger' });
  });
});
