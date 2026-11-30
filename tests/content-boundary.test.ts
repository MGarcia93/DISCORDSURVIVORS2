import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import { createEncounter, loadContent } from '../src/index.js';

type Fixture = typeof prototype;
type InvalidCase = [string, string, (data: Fixture) => void];

const cases: InvalidCase[] = [
  ['schemaVersion', 'Only content schema versions 1 and 2 are supported', (data) => { data.schemaVersion = 3; }],
  ['extra', 'Unknown field', (data) => { Reflect.set(data, 'extra', true); }],
  ['abilities[0].extra', 'Unknown field', (data) => { Reflect.set(data.abilities[0]!, 'extra', true); }],
  ['abilities[0].effects[0].duration', 'Unknown field', (data) => { Reflect.set(data.abilities[0]!.effects[0]!, 'duration', 2); }],
  ['actors[0].images', 'Unknown field', (data) => { Reflect.set(data.actors[0]!, 'images', []); }],
  ['encounters[0].extra', 'Unknown field', (data) => { Reflect.set(data.encounters[0]!, 'extra', true); }],
  ['encounters[0].combatants[0].extra', 'Unknown field', (data) => { Reflect.set(data.encounters[0]!.combatants[0]!, 'extra', true); }],
  ['abilities[0].effects[0].type', 'Unsupported effect type', (data) => { data.abilities[0]!.effects[0]!.type = 'poison'; }],
  ['actors[0].id', 'Expected a lowercase kebab-case ID', (data) => { data.actors[0]!.id = 'Invalid'; }],
  ['actors[0].abilityIds[0]', 'Unknown ability: missing', (data) => { data.actors[0]!.abilityIds = ['missing']; }],
  ['encounters[0].combatants[0].actorId', 'Unknown actor: missing', (data) => { data.encounters[0]!.combatants[0]!.actorId = 'missing'; }],
  ['actors[0].abilityIds[1]', 'Duplicate value: test-strike', (data) => { data.actors[0]!.abilityIds = ['test-strike', 'test-strike']; }],
  ['encounters[0].combatants[1].position', 'Duplicate value: ally:0', (data) => { data.encounters[0]!.combatants[1]!.position = 0; }],
  ['encounters[0].combatants[1].id', 'Duplicate value: ally-1', (data) => { data.encounters[0]!.combatants[1]!.id = 'ally-1'; }],
  ['abilities[2].id', 'Duplicate value: test-strike', (data) => { data.abilities.push(data.abilities[0]!); }],
  ['actors[2].id', 'Duplicate value: test-ally', (data) => { data.actors.push(data.actors[0]!); }],
  ['encounters[1].id', 'Duplicate value: test-4v2', (data) => { data.encounters.push(data.encounters[0]!); }],
  ['encounters[0].combatants', 'An encounter requires both sides', (data) => { data.encounters[0]!.combatants = data.encounters[0]!.combatants.slice(0, 4); }],
];

for (const key of ['abilities', 'actors', 'encounters']) {
  cases.push([key, 'Expected a non-empty array', (data) => { Reflect.set(data, key, []); }]);
}
for (const value of [0, -1, 1.5, '10', null]) {
  for (const key of ['speed', 'maxHp']) {
    cases.push([`actors[0].${key}`, 'Expected an integer between 1 and 9007199254740991', (data) => {
      Reflect.set(data.actors[0]!, key, value);
    }]);
  }
}
for (const value of [-1, 4, 0.5]) {
  cases.push(['encounters[0].combatants[0].position', 'Expected an integer between 0 and 3', (data) => {
    data.encounters[0]!.combatants[0]!.position = value;
  }]);
}
for (const value of [0, -1, 1.5]) {
  cases.push(['abilities[0].effects[0].amount', 'Expected an integer between 1 and 9007199254740991', (data) => {
    data.abilities[0]!.effects[0]!.amount = value;
  }]);
}

const fixturePath = new URL('../data/prototype/content.json', import.meta.url);
const hashFixture = () => createHash('sha256').update(readFileSync(fixturePath)).digest('hex');

describe('independent verification regressions', () => {
  it.each(cases)('reports exact diagnostic at %s without altering the fixture', (path, message, change) => {
    const before = hashFixture();
    const data = structuredClone(prototype);
    change(data);
    expect(loadContent(JSON.stringify(data))).toEqual({
      ok: false, error: { code: 'invalid-content', path, message },
    });
    expect(hashFixture()).toBe(before);
  });

  it.each(['{', ''])('reports a stable malformed-JSON diagnostic for %s', (source) => {
    const before = hashFixture();
    expect(loadContent(source)).toEqual({
      ok: false, error: { code: 'invalid-json', path: '$', message: 'Invalid JSON syntax' },
    });
    expect(hashFixture()).toBe(before);
  });

  it('freezes definitions recursively and accepts a data-only extension', () => {
    const before = hashFixture();
    const data = structuredClone(prototype);
    data.abilities.push({ id: 'combo', name: 'Combination', target: 'any', effects: [
      { type: 'damage', amount: 1 }, { type: 'heal', amount: 2 },
    ] });
    data.actors.push({ id: 'new-enemy', name: 'Renamed display', maxHp: 5, speed: 1, attackBonus: 1, defense: 5, abilityIds: ['combo'] });
    data.encounters[0]!.combatants[4]!.actorId = 'new-enemy';
    const loaded = loadContent(JSON.stringify(data));
    if (!loaded.ok) throw new Error(loaded.error.message);
    function assertFrozen(value: unknown): void {
      if (typeof value !== 'object' || value === null) return;
      expect(Object.isFrozen(value)).toBe(true);
      Object.values(value).forEach(assertFrozen);
    }
    assertFrozen(loaded.value);
    const encounter = createEncounter(loaded.value, 'test-4v2');
    if (!encounter.ok) throw new Error(encounter.error.message);
    expect(encounter.value.combatants[4]?.abilityIds).toEqual(['combo']);
    expect(hashFixture()).toBe(before);
  });
});
