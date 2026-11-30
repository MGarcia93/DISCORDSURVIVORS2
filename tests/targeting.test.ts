import { describe, expect, it } from 'vitest';
import { createBoard, type Cell } from '../src/combat/board.js';
import { createTargeting, targetableCells, previewTarget, rollTargetedAttack } from '../src/combat/targeting.js';
import { createRandomState, rollD20 } from '../src/combat/random.js';

const cross = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

function input() {
  const board = createBoard({
    width: 5, height: 5,
    tiles: Array.from({ length: 25 }, (_, index) => ({
      cell: { x: index % 5, y: Math.floor(index / 5) }, elevation: index === 4 ? 2 : 0, blocked: false,
    })),
    units: [
      { id: 'hero', cell: { x: 2, y: 2 }, maxStep: 1 },
      { id: 'brute', cell: { x: 3, y: 2 }, maxStep: 1 },
      { id: 'scout', cell: { x: 4, y: 2 }, maxStep: 1 },
      { id: 'friend', cell: { x: 3, y: 1 }, maxStep: 1 },
    ],
  });
  if (!board.ok) throw new Error(board.error.message);
  return {
    board: board.value, actorId: 'hero',
    rules: { range: 1, maxElevationDelta: 1, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] as const },
    factions: { hero: 'ally', brute: 'enemy', scout: 'enemy', friend: 'ally' } as const,
    sightBlockers: [] as Cell[],
  };
}

function targeting(value = input()) {
  const result = createTargeting(value);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('tactical targeting', () => {
  it('includes all eight surrounding cells at range one without changing orthogonal movement', () => {
    const cells = targetableCells(targeting());
    expect(cells).toHaveLength(9); // The center also permits self-targeted abilities.
    for (let y = 1; y <= 3; y++) for (let x = 1; x <= 3; x++) expect(cells).toContainEqual({ x, y });
    expect(cells).not.toContainEqual({ x: 4, y: 2 });
  });

  it('applies attack-specific range and elevation to the aim cell', () => {
    const value = input();
    value.rules.range = 2;
    expect(targetableCells(targeting(value))).not.toContainEqual({ x: 4, y: 0 });
    value.rules.maxElevationDelta = 2;
    expect(targetableCells(targeting(value))).toContainEqual({ x: 4, y: 0 });
  });

  it('blocks shots using explicit scenery cells, but never units in the trajectory', () => {
    const value = input();
    value.rules.range = 2;
    expect(targetableCells(targeting(value))).toContainEqual({ x: 4, y: 2 });
    value.sightBlockers = [{ x: 3, y: 2 }];
    expect(targetableCells(targeting(value))).not.toContainEqual({ x: 4, y: 2 });
    expect(targetableCells(targeting(value))).not.toContainEqual({ x: 3, y: 2 });
    expect(targetableCells(targeting(value))).toContainEqual({ x: 2, y: 4 });
  });

  it('previews a cross once per unit, selecting enemies but excluding allies', () => {
    const value = input();
    value.rules.area = [...cross, cross[0]!];
    const preview = previewTarget(targeting(value), { x: 3, y: 2 });
    expect(preview).toMatchObject({ ok: true, value: { targetIds: ['brute', 'scout'] } });
    if (!preview.ok) throw new Error(preview.error.message);
    expect(preview.value.cells).toHaveLength(5);
    expect(preview.value.cells).toContainEqual({ x: 3, y: 1 });
  });

  it('supports both factions and self-only geometry without choosing canonical ability kits', () => {
    const value = input();
    const both = createTargeting({ ...value, rules: { ...value.rules, area: cross, targetFactions: ['ally', 'enemy'] } });
    if (!both.ok) throw new Error(both.error.message);
    expect(previewTarget(both.value, { x: 3, y: 2 })).toMatchObject({
      ok: true, value: { targetIds: ['hero', 'brute', 'scout', 'friend'] },
    });
    const self = createTargeting({ ...value, rules: { ...value.rules, range: 0, targetFactions: ['ally'] } });
    if (!self.ok) throw new Error(self.error.message);
    expect(targetableCells(self.value)).toEqual([{ x: 2, y: 2 }]);
    expect(previewTarget(self.value, { x: 2, y: 2 })).toMatchObject({ ok: true, value: { targetIds: ['hero'] } });
  });

  it('clips configurable areas at board edges and permits an empty-cell aim', () => {
    const value = input();
    value.rules.range = 2;
    value.rules.area = cross;
    const preview = previewTarget(targeting(value), { x: 0, y: 0 });
    expect(preview).toMatchObject({ ok: true, value: { targetIds: [], cells: [
      { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 },
    ] } });
  });

  it('rejects an invalid aim without changing state or rolling gameplay dice', () => {
    const state = targeting();
    const before = JSON.stringify(state);
    expect(previewTarget(state, { x: 4, y: 4 })).toMatchObject({ ok: false, error: { code: 'invalid-target' } });
    expect(previewTarget(state, { x: 1.5, y: 2 })).toMatchObject({ ok: false });
    expect(JSON.stringify(state)).toBe(before);
  });

  it('rejects invalid ability geometry, missing factions and invalid sight blockers atomically', () => {
    const value = input();
    const cases = [
      { ...value, actorId: 'missing' },
      { ...value, rules: { ...value.rules, range: -1 } },
      { ...value, rules: { ...value.rules, maxElevationDelta: 0.5 } },
      { ...value, rules: { ...value.rules, area: [] } },
      { ...value, rules: { ...value.rules, area: [{ x: Infinity, y: 0 }] } },
      { ...value, factions: {} },
      { ...value, sightBlockers: [{ x: 5, y: 0 }] },
    ];
    for (const candidate of cases) {
      const before = JSON.stringify(candidate);
      expect(createTargeting(candidate)).toMatchObject({ ok: false, error: { code: 'invalid-targeting' } });
      expect(JSON.stringify(candidate)).toBe(before);
    }
  });

  it('rolls exactly once per affected enemy using the production deterministic generator', () => {
    const value = input();
    value.rules.area = [...cross, cross[0]!];
    const state = targeting(value);
    const seeded = createRandomState(123);
    if (!seeded.ok) throw new Error(seeded.error.message);
    const first = rollD20(seeded.value);
    if (!first.ok) throw new Error(first.error.message);
    const second = rollD20(first.value.random);
    if (!second.ok) throw new Error(second.error.message);
    const before = JSON.stringify({ state, random: seeded.value });
    const result = rollTargetedAttack(state, { x: 3, y: 2 }, seeded.value);
    expect(result).toMatchObject({ ok: true, value: {
      preview: { targetIds: ['brute', 'scout'] },
      rolls: [{ targetId: 'brute', roll: first.value.roll }, { targetId: 'scout', roll: second.value.roll }],
      random: second.value.random,
    } });
    expect(JSON.stringify({ state, random: seeded.value })).toBe(before);
    expect(rollTargetedAttack(state, { x: 3, y: 2 }, seeded.value)).toEqual(result);
    expect(rollTargetedAttack(state, { x: 4, y: 4 }, seeded.value)).toMatchObject({ ok: false });
  });

  it('spends no dice on an empty area and treats the enemy caster own side as allies', () => {
    const state = targeting();
    const seeded = createRandomState(1);
    if (!seeded.ok) throw new Error(seeded.error.message);
    expect(rollTargetedAttack(state, { x: 1, y: 1 }, seeded.value)).toMatchObject({
      ok: true, value: { rolls: [], random: seeded.value },
    });
    const enemy = createTargeting({ ...input(), actorId: 'brute' });
    if (!enemy.ok) throw new Error(enemy.error.message);
    expect(previewTarget(enemy.value, { x: 2, y: 2 })).toMatchObject({ ok: true, value: { targetIds: ['hero'] } });
    expect(previewTarget(enemy.value, { x: 4, y: 2 })).toMatchObject({ ok: true, value: { targetIds: [] } });
  });
});
