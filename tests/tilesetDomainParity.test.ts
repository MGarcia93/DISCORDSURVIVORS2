import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { createDemoSession, DEMO_AI_PROFILE } from '../src/tactical/demo.js';
import { openTacticalBattle, performTacticalCommand } from '../src/presentation/tacticalBattleSession.js';

test('visual integration preserves existing command results and rejected-command state', () => {
  const created = createDemoSession();
  if (!created.ok) throw new Error(created.error.message);
  let view = openTacticalBattle(created.value, DEMO_AI_PROFILE).view;
  const hash = () => createHash('sha256').update(JSON.stringify(view)).digest('hex');
  for (const to of [{ x: -1, y: 5 }, { x: 99, y: 99 }]) {
    const before = hash();
    const result = performTacticalCommand(view, { type: 'move', to }, DEMO_AI_PROFILE);
    expect(result).toMatchObject({ ok: false, error: { code: 'unreachable-cell', path: 'destination' } });
    expect(hash()).toBe(before);
  }
  const moved = performTacticalCommand(view, { type: 'move', to: { x: 2, y: 5 } }, DEMO_AI_PROFILE);
  if (!moved.ok) throw new Error(moved.error.message);
  view = moved.value.view;
  expect(view.session.snapshot.board.units.find((unit) => unit.id === 'ranger')?.cell).toEqual({ x: 2, y: 5 });
  expect(view.session.snapshot.movement?.remaining).toBe(4);
  const waited = performTacticalCommand(view, { type: 'wait' }, DEMO_AI_PROFILE);
  expect(waited.ok).toBe(true);
});
