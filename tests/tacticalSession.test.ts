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

  it('accepts optional cure lists and rejects malformed consumable definitions', () => {
    const state = sessionFixture();
    const cure = { id: 'antidote', healing: 0, cures: ['poisoned'], target: 'ally', range: 1, maxElevationDelta: 1 };
    const accepted = createTacticalSession({ ...state, potions: [...state.potions, cure] } as never);
    expect(accepted).toMatchObject({ ok: true });
    if (accepted.ok) expect(accepted.value.potions.at(-1)).toEqual(cure);
    for (const potion of [
      { id: 'bad', healing: 0, target: 'ally', range: 1, maxElevationDelta: 1 },
      { id: 'bad', healing: 0, cures: [], target: 'ally', range: 1, maxElevationDelta: 1 },
      { id: 'bad', healing: 0, cures: ['bleeding'], target: 'ally', range: 1, maxElevationDelta: 1 },
      { id: 'bad', healing: 0, cures: ['poisoned', 'poisoned'], target: 'ally', range: 1, maxElevationDelta: 1 },
      { id: 'bad', healing: 1, cures: ['poisoned'], target: 'self', range: 0, maxElevationDelta: 0, extra: true },
    ]) {
      expect(createTacticalSession({ ...state, potions: [...state.potions, potion] } as never)).toMatchObject({ ok: false });
    }
  });
});
