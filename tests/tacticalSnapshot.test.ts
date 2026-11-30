import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import {
  loadContent, createEncounter, createConditionCombat, createRandomState, createAbilityUses,
  exportCombatSnapshot, importCombatSnapshot,
} from '../src/index.js';
import {
  migrateCombatSnapshotV1, importTacticalCombatSnapshot, exportTacticalCombatSnapshot,
  type TacticalMigration,
} from '../src/combat/tacticalSnapshot.js';
import { moveUnit } from '../src/combat/movement.js';

function legacy() {
  const content = loadContent(JSON.stringify(prototype));
  if (!content.ok) throw new Error(content.error.message);
  const encounter = createEncounter(content.value, 'test-4v2');
  const random = createRandomState(123);
  if (!encounter.ok || !random.ok) throw new Error('Invalid fixture');
  const combat = createConditionCombat(encounter.value, random.value);
  if (!combat.ok) throw new Error(combat.error.message);
  const uses = createAbilityUses(encounter.value, [{ abilityId: 'test-heal', maxUses: 3 }]);
  if (!uses.ok) throw new Error(uses.error.message);
  const saved = exportCombatSnapshot(content.value, combat.value, uses.value);
  if (!saved.ok) throw new Error(saved.error.message);
  return saved.value;
}

function layout(): TacticalMigration {
  return {
    terrain: { width: 4, height: 3, tiles: Array.from({ length: 12 }, (_, i) => ({
      cell: { x: i % 4, y: Math.floor(i / 4) }, elevation: i === 5 ? 1 : 0, blocked: false,
    })) },
    slots: [
      ...[0, 1, 2, 3].map((position) => ({ side: 'ally' as const, position, cell: { x: position, y: 0 }, maxStep: 1 })),
      ...[0, 1].map((position) => ({ side: 'enemy' as const, position, cell: { x: position, y: 2 }, maxStep: 1 })),
    ],
    movement: null, sightBlockers: [{ x: 3, y: 2 }],
  };
}

function migrated() {
  const result = migrateCombatSnapshotV1(legacy(), layout());
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('tactical snapshot v2', () => {
  it('migrates real codec-produced v1 bytes with explicit terrain and side/slot mapping', () => {
    const source = legacy();
    const previous = importCombatSnapshot(source);
    const result = migrateCombatSnapshotV1(source, layout());
    if (!previous.ok || !result.ok) throw new Error('Expected valid migration');
    expect(result.value).toMatchObject({ ...previous.value, schemaVersion: 2, movement: null });
    expect(result.value.board.units.find((unit) => unit.id === 'enemy-1')?.cell).toEqual({ x: 0, y: 2 });
    expect(result.value.board.units.find((unit) => unit.id === 'ally-1')?.cell).toEqual({ x: 0, y: 0 });
    expect(importCombatSnapshot(source)).toEqual(previous);
  });

  it('roundtrips stable bytes with independent state and keeps the legacy reader unchanged', () => {
    const state = migrated();
    const saved = exportTacticalCombatSnapshot(state);
    if (!saved.ok) throw new Error(saved.error.message);
    const restored = importTacticalCombatSnapshot(saved.value);
    if (!restored.ok) throw new Error(restored.error.message);
    expect(restored.value).toEqual(state);
    expect(exportTacticalCombatSnapshot(restored.value)).toEqual(saved);
    restored.value.combat.encounter.combatants[0]!.hp--;
    expect(state.combat.encounter.combatants[0]?.hp).toBe(20);
    expect(importCombatSnapshot(saved.value)).toMatchObject({ ok: false });
  });

  it('preserves HP, deaths, conditions, timeline, RNG, action and historical usage records', () => {
    const raw = JSON.parse(legacy());
    raw.combat.encounter.combatants[0].hp = 7;
    raw.combat.encounter.combatants[1].hp = 0;
    raw.combat.encounter.combatants[1].status = 'dead';
    raw.combat.timeline.actors.splice(1, 1);
    raw.combat.turn = { actorId: 'ally-1', acted: true };
    raw.combat.conditions = [{ actorId: 'ally-1', type: 'poisoned', turns: 2, damage: 1, fresh: true }];
    raw.combat.rescuedBy = ['ally-1'];
    raw.uses.find((entry: { actorId: string; abilityId: string }) => entry.actorId === 'ally-1' && entry.abilityId === 'test-heal').remaining = 1;
    raw.uses.push({ actorId: 'past-owner', abilityId: 'test-heal', maxUses: 3, remaining: 0 });
    const plan = { ...layout(), movement: { unitId: 'ally-1', allowance: 5, remaining: 2 } };
    const result = migrateCombatSnapshotV1(JSON.stringify(raw), plan);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.value.combat).toEqual(raw.combat);
    expect(result.value.uses).toEqual(raw.uses);
    expect(result.value.board.units).toHaveLength(6); // Positional history, not a corpse occupancy rule.
    expect(result.value.movement?.remaining).toBe(2);
  });

  it('restores poison-downed active turns and terminal empty timelines without finalizing deaths', () => {
    const raw = JSON.parse(legacy());
    raw.combat.encounter.combatants[0].hp = 0;
    raw.combat.encounter.combatants[0].status = 'downed';
    raw.combat.timeline.actors.shift();
    raw.combat.turn = { actorId: 'ally-1', acted: false };
    const plan = { ...layout(), movement: { unitId: 'ally-1', allowance: 5, remaining: 0 } };
    const result = migrateCombatSnapshotV1(JSON.stringify(raw), plan);
    expect(result).toMatchObject({ ok: true, value: { combat: raw.combat } });
    raw.combat.turn = null;
    raw.combat.timeline.actors = [];
    for (const actor of raw.combat.encounter.combatants) { actor.hp = 0; actor.status = 'dead'; }
    expect(migrateCombatSnapshotV1(JSON.stringify(raw), layout())).toMatchObject({ ok: true, value: { combat: raw.combat } });
  });

  it('resumes movement with identical costs after loading without refilling an acted turn', () => {
    const raw = JSON.parse(legacy());
    raw.combat.turn = { actorId: 'ally-1', acted: true };
    const plan = { ...layout(), movement: { unitId: 'ally-1', allowance: 5, remaining: 2 } };
    const migrated = migrateCombatSnapshotV1(JSON.stringify(raw), plan);
    if (!migrated.ok) throw new Error(migrated.error.message);
    const saved = exportTacticalCombatSnapshot(migrated.value);
    if (!saved.ok) throw new Error(saved.error.message);
    const loaded = importTacticalCombatSnapshot(saved.value);
    if (!loaded.ok || !loaded.value.movement || !migrated.value.movement) throw new Error('Missing movement');
    const destination = { x: 1, y: 1 };
    const before = moveUnit({ board: migrated.value.board, ...migrated.value.movement }, destination);
    const after = moveUnit({ board: loaded.value.board, ...loaded.value.movement }, destination);
    expect(after).toEqual(before);
    expect(after).toMatchObject({ ok: true, value: { cost: 2, state: { remaining: 0 } } });
    expect(loaded.value.combat.turn?.acted).toBe(true);
  });

  it('rejects missing migration coverage, occupied cells and invented turn budgets atomically', () => {
    const source = legacy();
    for (const plan of [
      { ...layout(), slots: layout().slots.slice(1) },
      { ...layout(), slots: layout().slots.map((slot) => ({ ...slot, cell: { x: 0, y: 0 } })) },
      { ...layout(), movement: { unitId: 'ally-1', allowance: 5, remaining: 2 } },
    ]) {
      const before = JSON.stringify(plan);
      expect(migrateCombatSnapshotV1(source, plan)).toMatchObject({ ok: false });
      expect(JSON.stringify(plan)).toBe(before);
      expect(legacy()).toBe(source);
    }
  });

  it('rejects malformed nested board/resource data without coercion or mutation', () => {
    const state = migrated();
    const cases = [
      { ...state, schemaVersion: 3 },
      { ...state, extra: true },
      { ...state, board: null },
      { ...state, board: { ...state.board, units: state.board.units.slice(1) } },
      { ...state, board: { ...state.board, tiles: [{ ...state.board.tiles[0], elevation: -1 }, ...state.board.tiles.slice(1)] } },
      { ...state, board: { ...state.board, tiles: [{ ...state.board.tiles[0], extra: true }, ...state.board.tiles.slice(1)] } },
      { ...state, sightBlockers: [{ x: 100, y: 0 }] },
      { ...state, movement: { unitId: 'ally-1', allowance: 5, remaining: 6 } },
    ];
    for (const input of cases) {
      const bytes = JSON.stringify(input);
      expect(importTacticalCombatSnapshot(bytes)).toMatchObject({ ok: false });
      expect(JSON.stringify(input)).toBe(bytes);
    }
    expect(importTacticalCombatSnapshot('{')).toMatchObject({ ok: false, error: { code: 'invalid-json' } });
    expect(importTacticalCombatSnapshot(legacy())).toMatchObject({ ok: false, error: { code: 'unsupported-snapshot-version' } });
  });

  it.each([{ x: 2, y: 1 }, { x: 999, y: 999 }])('rejects an unused explicit slot mapping at %j', (cell) => {
    const source = legacy();
    const plan = layout();
    const extra = { ...plan, slots: [...plan.slots, { side: 'enemy' as const, position: 3, cell, maxStep: 0 }] };
    const before = JSON.stringify(extra);
    expect(migrateCombatSnapshotV1(source, extra)).toMatchObject({
      ok: false, error: { code: 'invalid-snapshot', path: 'migration.slots' },
    });
    expect(JSON.stringify(extra)).toBe(before);
    expect(legacy()).toBe(source);
  });
});
