import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import { loadContent, createEncounter } from '../src/index.js';

function fixture() {
  return {
    ...structuredClone(prototype), schemaVersion: 2,
    abilities: prototype.abilities.map((ability) => ({ ...structuredClone(ability), tactical: {
      range: 1, maxElevationDelta: 1,
      area: [{ x: 0, y: 0 }, { x: -1, y: 0 }], targetFactions: ['enemy'],
    } })),
    actors: prototype.actors.map((actor) => ({ ...structuredClone(actor), movement: { allowance: 5, maxStep: 1 } })),
    encounters: prototype.encounters.map((encounter) => ({ ...encounter,
      combatants: encounter.combatants.map((unit, index) => ({ ...unit, cell: { x: index, y: 0 }, elevation: 0 })),
    })),
  };
}

describe('tactical content schema', () => {
  it('loads v2 tactical ability geometry, movement and spawns as immutable data', () => {
    const source = fixture();
    const result = loadContent(JSON.stringify(source));
    expect(result).toMatchObject({ ok: true, value: source });
    if (!result.ok) throw new Error(result.error.message);
    expect(Object.isFrozen(result.value.abilities[0]?.tactical?.area[0])).toBe(true);
    expect(Object.isFrozen(result.value.actors[0]?.movement)).toBe(true);
    expect(Object.isFrozen(result.value.encounters[0]?.combatants[0]?.cell)).toBe(true);
    expect(loadContent(JSON.stringify(result.value))).toEqual(result);
  });

  it('keeps v1 output and legacy encounter behavior unchanged without inventing tactical defaults', () => {
    const result = loadContent(JSON.stringify(prototype));
    expect(result).toEqual({ ok: true, value: prototype });
    if (!result.ok) throw new Error(result.error.message);
    expect(result.value.abilities[0]).not.toHaveProperty('tactical');
    expect(result.value.actors[0]).not.toHaveProperty('movement');
    expect(createEncounter(result.value, 'test-4v2')).toMatchObject({ ok: true });
  });

  it('allows legacy definitions in v2, preserving omission until explicit tactical configuration', () => {
    const source = { ...prototype, schemaVersion: 2 };
    expect(loadContent(JSON.stringify(source))).toEqual({ ok: true, value: source });
  });

  it.each([
    ['abilities[0].tactical.range', (data: ReturnType<typeof fixture>) => { data.abilities[0]!.tactical.range = -1; }],
    ['abilities[0].tactical.maxElevationDelta', (data: ReturnType<typeof fixture>) => { data.abilities[0]!.tactical.maxElevationDelta = 0.5; }],
    ['abilities[0].tactical.area', (data: ReturnType<typeof fixture>) => { data.abilities[0]!.tactical.area = []; }],
    ['abilities[0].tactical.area[0].x', (data: ReturnType<typeof fixture>) => { data.abilities[0]!.tactical.area[0]!.x = 0.5; }],
    ['abilities[0].tactical.targetFactions[0]', (data: ReturnType<typeof fixture>) => { data.abilities[0]!.tactical.targetFactions = ['neutral']; }],
    ['actors[0].movement.allowance', (data: ReturnType<typeof fixture>) => { data.actors[0]!.movement.allowance = -1; }],
    ['actors[0].movement.maxStep', (data: ReturnType<typeof fixture>) => { data.actors[0]!.movement.maxStep = 0.5; }],
    ['encounters[0].combatants[0].cell.x', (data: ReturnType<typeof fixture>) => { data.encounters[0]!.combatants[0]!.cell.x = -1; }],
    ['encounters[0].combatants[0].elevation', (data: ReturnType<typeof fixture>) => { data.encounters[0]!.combatants[0]!.elevation = -1; }],
    ['encounters[0].combatants[4].cell', (data: ReturnType<typeof fixture>) => { data.encounters[0]!.combatants[4]!.cell = { x: 0, y: 0 }; }],
  ])('rejects malformed tactical data at %s without changing the source', (path, change) => {
    const data = fixture();
    change(data);
    const before = JSON.stringify(data);
    expect(loadContent(before)).toMatchObject({ ok: false, error: { code: 'invalid-content', path } });
    expect(JSON.stringify(data)).toBe(before);
  });

  it('keeps tactical fields out of v1 and rejects unknown nested fields', () => {
    const old = { ...fixture(), schemaVersion: 1 };
    expect(loadContent(JSON.stringify(old))).toMatchObject({ ok: false, error: { path: 'abilities[0].tactical' } });
    const source = fixture();
    Object.assign(source.abilities[0]!.tactical, { typo: true });
    expect(loadContent(JSON.stringify(source))).toMatchObject({ ok: false, error: { path: 'abilities[0].tactical.typo' } });
  });

  it('requires cell and elevation together and rejects unsupported future versions', () => {
    const source = fixture();
    Reflect.deleteProperty(source.encounters[0]!.combatants[0]!, 'elevation');
    expect(loadContent(JSON.stringify(source))).toMatchObject({ ok: false, error: { path: 'encounters[0].combatants[0].elevation' } });
    expect(loadContent(JSON.stringify({ ...prototype, schemaVersion: 3 }))).toMatchObject({ ok: false, error: { path: 'schemaVersion' } });
  });

  it('does not silently run tactical content through the legacy slot-based constructor', () => {
    const loaded = loadContent(JSON.stringify(fixture()));
    if (!loaded.ok) throw new Error(loaded.error.message);
    const before = JSON.stringify(loaded.value);
    expect(createEncounter(loaded.value, 'test-4v2')).toMatchObject({ ok: false, error: { code: 'invalid-content', path: 'schemaVersion' } });
    expect(JSON.stringify(loaded.value)).toBe(before);
  });
});
