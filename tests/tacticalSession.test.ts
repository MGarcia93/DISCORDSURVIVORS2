import { describe, expect, it } from 'vitest';
import { sessionFixture, value } from './helpers/tacticalSessionFixture.js';
import { createTacticalSession, exportTacticalSession, importTacticalSession } from '../src/combat/tacticalSession.js';
import { beginTacticalTurn } from '../src/combat/tacticalTurn.js';
import { inspectTacticalLocation } from '../src/combat/interaction.js';
import { exportTacticalCombatSnapshot } from '../src/combat/tacticalSnapshot.js';

describe('tactical session persistence', () => {
  it('preserves inventory, search/check configuration, spent action and movement with stable bytes', () => {
    const state = value(inspectTacticalLocation(value(beginTacticalTurn(sessionFixture())), 'chest')).state;
    const bytes = value(exportTacticalSession(state));
    const restored = value(importTacticalSession(bytes));
    expect(restored).toEqual(state);
    expect(value(exportTacticalSession(restored))).toBe(bytes);
    expect(value(exportTacticalCombatSnapshot(restored.snapshot))).toBe(value(exportTacticalCombatSnapshot(state.snapshot)));
    restored.snapshot.combat.encounter.combatants[0]!.hp = 1;
    expect(state.snapshot.combat.encounter.combatants[0]?.hp).toBe(20);
    expect(inspectTacticalLocation(value(importTacticalSession(bytes)), 'chest')).toMatchObject({ ok: false });
  });

  it('rejects corrupt or incomplete interaction state without changing inputs', () => {
    const state = sessionFixture();
    for (const input of [
      { ...state, inventory: [{ potionId: 'missing', quantity: 1 }] },
      { ...state, inventory: [{ potionId: 'small', quantity: -1 }] },
      { ...state, allowances: {} },
      { ...state, searches: state.searches.map((point) => ({ ...point, found: true, attempted: false })) },
      { ...state, checks: state.checks.map((check) => ({ ...check, modifier: Number.MAX_SAFE_INTEGER })) },
      { ...state, extra: true },
    ]) {
      const before = JSON.stringify(input);
      expect(importTacticalSession(before)).toMatchObject({ ok: false });
      expect(JSON.stringify(input)).toBe(before);
    }
    expect(createTacticalSession(state)).toMatchObject({ ok: true });
    expect(importTacticalSession('{')).toMatchObject({ ok: false });
  });
});
