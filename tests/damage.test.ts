import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import { applyDamage, createEncounter, loadContent } from '../src/index.js';
import type { DamageResult, EncounterState } from '../src/index.js';

function unwrap(result: DamageResult): EncounterState {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function encounter(): EncounterState {
  const loaded = loadContent(JSON.stringify(prototype));
  if (!loaded.ok) throw new Error(loaded.error.message);
  const created = createEncounter(loaded.value, 'test-4v2');
  if (!created.ok) throw new Error(created.error.message);
  return created.value;
}

function combatant(state: EncounterState, id: string) {
  const found = state.combatants.find((entry) => entry.id === id);
  if (!found) throw new Error(`Missing ${id}`);
  return found;
}

describe('damage application', () => {
  it('subtracts HP from exactly one target and leaves other combatants untouched', () => {
    const before = encounter();
    const snapshot = JSON.stringify(before);
    const damaged = unwrap(applyDamage(before, 'enemy-1', 5));
    expect(combatant(damaged, 'enemy-1').hp).toBe(7);
    expect(combatant(damaged, 'enemy-1').status).toBe('alive');
    for (const id of ['ally-1', 'ally-2', 'ally-3', 'ally-4', 'enemy-2']) {
      expect(combatant(damaged, id)).toEqual(combatant(before, id));
    }
    expect(JSON.stringify(before)).toBe(snapshot);
    expect(damaged.encounterId).toBe('test-4v2');
  });

  it('returns a new encounter whose combatant objects are not shared with the input', () => {
    const before = encounter();
    const damaged = unwrap(applyDamage(before, 'enemy-2', 1));
    expect(damaged).not.toBe(before);
    expect(damaged.combatants).not.toBe(before.combatants);
    expect(combatant(damaged, 'enemy-2')).not.toBe(combatant(before, 'enemy-2'));
    combatant(damaged, 'enemy-2').hp = 99;
    expect(combatant(before, 'enemy-2').hp).toBe(12);
  });

  it('leaves an ally at zero HP downed, not dead', () => {
    const damaged = unwrap(applyDamage(encounter(), 'ally-3', 20));
    expect(combatant(damaged, 'ally-3')).toMatchObject({ hp: 0, status: 'downed' });
    expect(combatant(damaged, 'ally-1').status).toBe('alive');
  });

  it('leaves an enemy at zero HP dead', () => {
    const damaged = unwrap(applyDamage(encounter(), 'enemy-1', 12));
    expect(combatant(damaged, 'enemy-1')).toMatchObject({ hp: 0, status: 'dead' });
    expect(combatant(damaged, 'enemy-2').status).toBe('alive');
  });

  it('clamps overkill damage to zero HP instead of negative values', () => {
    const ally = unwrap(applyDamage(encounter(), 'ally-1', 999));
    const enemy = unwrap(applyDamage(encounter(), 'enemy-2', 999));
    expect(combatant(ally, 'ally-1')).toMatchObject({ hp: 0, status: 'downed' });
    expect(combatant(enemy, 'enemy-2')).toMatchObject({ hp: 0, status: 'dead' });
  });

  it('treats zero damage as a valid no-op for a living target', () => {
    const before = encounter();
    const damaged = unwrap(applyDamage(before, 'ally-2', 0));
    expect(combatant(damaged, 'ally-2')).toEqual(combatant(before, 'ally-2'));
    expect(combatant(damaged, 'ally-2').status).toBe('alive');
  });

  it('does not apply damage twice to an already downed ally', () => {
    const downed = unwrap(applyDamage(encounter(), 'ally-4', 20));
    const result = applyDamage(downed, 'ally-4', 5);
    expect(result).toMatchObject({ ok: false, error: { code: 'invalid-target', path: 'targetId' } });
    expect(combatant(downed, 'ally-4')).toMatchObject({ hp: 0, status: 'downed' });
  });

  it('does not apply damage to a dead enemy', () => {
    const dead = unwrap(applyDamage(encounter(), 'enemy-1', 12));
    expect(applyDamage(dead, 'enemy-1', 1)).toMatchObject({
      ok: false, error: { code: 'invalid-target', path: 'targetId' },
    });
  });

  it('rejects unknown combatants without touching the encounter', () => {
    const before = encounter();
    const snapshot = JSON.stringify(before);
    expect(applyDamage(before, 'missing', 3)).toMatchObject({
      ok: false, error: { code: 'unknown-combatant', path: 'targetId' },
    });
    expect(JSON.stringify(before)).toBe(snapshot);
  });

  it.each([-1, 1.5, NaN, Infinity, -Infinity, 0.5, Number.MAX_SAFE_INTEGER + 2])(
    'rejects invalid damage %s', (amount) => {
      const before = encounter();
      const snapshot = JSON.stringify(before);
      expect(applyDamage(before, 'enemy-1', amount)).toMatchObject({
        ok: false, error: { code: 'invalid-damage', path: 'amount' },
      });
      expect(JSON.stringify(before)).toBe(snapshot);
    },
  );

  it('rejects missing or malformed encounters and target ids', () => {
    const before = encounter();
    expect(applyDamage(before, '', 1)).toMatchObject({ ok: false, error: { code: 'unknown-combatant' } });
    expect(applyDamage({ encounterId: 'x' } as EncounterState, 'enemy-1', 1)).toMatchObject({
      ok: false, error: { code: 'invalid-damage', path: 'encounter' },
    });
    expect(applyDamage(before, 'enemy-1', '3' as unknown as number)).toMatchObject({
      ok: false, error: { code: 'invalid-damage', path: 'amount' },
    });
  });

  it('keeps independent encounters isolated', () => {
    const first = unwrap(applyDamage(encounter(), 'enemy-1', 4));
    const second = encounter();
    expect(combatant(second, 'enemy-1').hp).toBe(12);
    expect(combatant(first, 'enemy-1').hp).toBe(8);
  });
});
