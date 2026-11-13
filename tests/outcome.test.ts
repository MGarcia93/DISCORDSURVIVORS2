import { describe, expect, it } from 'vitest';
import { combatOutcome, createEncounter, finalizeCombat, loadContent } from '../src/index.js';
import type { EncounterState } from '../src/index.js';
import prototype from '../data/prototype/content.json' with { type: 'json' };

function encounter(): EncounterState {
  const loaded = loadContent(JSON.stringify(prototype));
  if (!loaded.ok) throw new Error(loaded.error.message);
  const created = createEncounter(loaded.value, 'test-4v2');
  if (!created.ok) throw new Error(created.error.message);
  return created.value;
}
function withStatuses(statuses: Record<string, 'alive' | 'downed' | 'dead'>): EncounterState {
  const state = encounter();
  return {
    ...state,
    combatants: state.combatants.map((actor) => {
      const status = statuses[actor.id] ?? actor.status;
      return { ...actor, status, hp: status === 'alive' ? actor.hp : 0 };
    }),
  };
}

describe('combat outcome and closure', () => {
  it('reports ongoing while both sides keep a living combatant', () => {
    expect(combatOutcome(encounter())).toEqual({ ok: true, value: { outcome: 'ongoing' } });
    const wounded = withStatuses({ 'ally-1': 'downed', 'ally-2': 'dead', 'enemy-2': 'dead' });
    expect(combatOutcome(wounded)).toEqual({ ok: true, value: { outcome: 'ongoing' } });
  });

  it('reports victory once every enemy is dead and defeat once no ally can act', () => {
    expect(combatOutcome(withStatuses({ 'enemy-1': 'dead', 'enemy-2': 'dead' })))
      .toEqual({ ok: true, value: { outcome: 'victory' } });
    const defeat = withStatuses({ 'ally-1': 'downed', 'ally-2': 'downed', 'ally-3': 'dead', 'ally-4': 'downed' });
    expect(combatOutcome(defeat)).toEqual({ ok: true, value: { outcome: 'defeat' } });
  });

  it('rejects an ambiguous state where neither side has a living combatant', () => {
    const ambiguous = withStatuses({
      'ally-1': 'downed', 'ally-2': 'downed', 'ally-3': 'downed', 'ally-4': 'downed',
      'enemy-1': 'dead', 'enemy-2': 'dead',
    });
    expect(combatOutcome(ambiguous)).toMatchObject({ ok: false, error: { code: 'ambiguous-outcome' } });
    expect(finalizeCombat(ambiguous)).toMatchObject({ ok: false, error: { code: 'ambiguous-outcome' } });
  });

  it('kills allies still downed when the combat ends, without touching the living or enemies', () => {
    const victory = withStatuses({ 'ally-2': 'downed', 'enemy-1': 'dead', 'enemy-2': 'dead' });
    const snapshot = JSON.stringify(victory);
    const result = finalizeCombat(victory);
    expect(result).toMatchObject({ ok: true, value: { outcome: 'victory' } });
    if (!result.ok) throw new Error(result.error.message);
    const statuses = Object.fromEntries(result.value.encounter.combatants.map((actor) => [actor.id, actor.status]));
    expect(statuses).toEqual({
      'ally-1': 'alive', 'ally-2': 'dead', 'ally-3': 'alive', 'ally-4': 'alive', 'enemy-1': 'dead', 'enemy-2': 'dead',
    });
    expect(JSON.stringify(victory)).toBe(snapshot);
    expect(JSON.stringify(result.value.encounter)).not.toBe(snapshot);
  });

  it('kills downed allies on defeat and never revives anyone', () => {
    const defeat = withStatuses({ 'ally-1': 'downed', 'ally-2': 'downed', 'ally-3': 'downed', 'ally-4': 'dead' });
    const result = finalizeCombat(defeat);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.value.outcome).toBe('defeat');
    expect(result.value.encounter.combatants.filter((actor) => actor.side === 'ally').map((actor) => actor.status))
      .toEqual(['dead', 'dead', 'dead', 'dead']);
    expect(result.value.encounter.combatants[4]?.status).toBe('alive');
  });

  it('refuses to close an unfinished combat and preserves it unchanged', () => {
    const state = encounter();
    const snapshot = JSON.stringify(state);
    expect(finalizeCombat(state)).toMatchObject({ ok: false, error: { code: 'combat-ongoing' } });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('keeps HP and abilities untouched by closure and returns ordinary copies', () => {
    const victory = withStatuses({ 'ally-3': 'downed', 'enemy-1': 'dead', 'enemy-2': 'dead' });
    const result = finalizeCombat(victory);
    if (!result.ok) throw new Error(result.error.message);
    const before = victory.combatants.find((actor) => actor.id === 'ally-1')!;
    const after = result.value.encounter.combatants.find((actor) => actor.id === 'ally-1')!;
    expect(after).toEqual(before);
    expect(after).not.toBe(before);
    after.abilityIds.push('mutated');
    expect(before.abilityIds).toEqual(['test-strike', 'test-heal']);
  });

  it.each([
    ['nothing', {}],
    ['a string', 'test'],
    ['no combatants', { encounterId: 'x', combatants: 'no' }],
  ])('rejects malformed encounters such as %s', (_name, value) => {
    expect(combatOutcome(value as EncounterState)).toMatchObject({ ok: false, error: { code: 'invalid-encounter' } });
    expect(finalizeCombat(value as EncounterState)).toMatchObject({ ok: false, error: { code: 'invalid-encounter' } });
  });
});
