import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import { createEncounter, loadContent } from '../src/index.js';

function loadFixture() {
  const result = loadContent(JSON.stringify(prototype));
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('content loading and encounter construction', () => {
  it('loads a provisional 4 vs 2 encounter through the public API', () => {
    const content = loadFixture();
    const result = createEncounter(content, 'test-4v2');
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.value.encounterId).toBe('test-4v2');
    expect(result.value.combatants.filter((actor) => actor.side === 'ally')).toHaveLength(4);
    expect(result.value.combatants.filter((actor) => actor.side === 'enemy')).toHaveLength(2);
    expect(result.value.combatants.every((actor) => actor.hp === actor.maxHp)).toBe(true);
    expect(result.value.combatants.every((actor) => actor.status === 'alive')).toBe(true);
  });

  it('isolates repeated actors, separate encounters and source definitions', () => {
    const content = loadFixture();
    const before = JSON.stringify(content);
    const first = createEncounter(content, 'test-4v2');
    const second = createEncounter(content, 'test-4v2');
    if (!first.ok || !second.ok) throw new Error('Expected valid encounters');
    const enemy = first.value.combatants.find((actor) => actor.id === 'enemy-1');
    const other = first.value.combatants.find((actor) => actor.id === 'enemy-2');
    if (!enemy || !other) throw new Error('Expected two enemies');
    enemy.hp = 1;
    enemy.abilityIds.push('local-only');
    expect(other.hp).toBe(12);
    expect(other.abilityIds).toEqual(['test-strike']);
    expect(second.value.combatants.find((actor) => actor.id === 'enemy-1')?.hp).toBe(12);
    expect(second.value.combatants.find((actor) => actor.id === 'enemy-1')?.abilityIds).toEqual(['test-strike']);
    expect(JSON.stringify(content)).toBe(before);
  });

  it.each([
    ['actors[0].abilityIds[0]', (data: typeof prototype) => { data.actors[0]!.abilityIds[0] = 'missing'; }],
    ['encounters[0].combatants[0].actorId', (data: typeof prototype) => { data.encounters[0]!.combatants[0]!.actorId = 'missing'; }],
    ['actors[1].id', (data: typeof prototype) => { data.actors[1]!.id = data.actors[0]!.id; }],
    ['actors[0].maxHp', (data: typeof prototype) => { data.actors[0]!.maxHp = 0; }],
    ['actors[0].speed', (data: typeof prototype) => { data.actors[0]!.speed = -1; }],
    ['encounters[0].combatants[0].position', (data: typeof prototype) => { data.encounters[0]!.combatants[0]!.position = 4; }],
    ['encounters[0].combatants[1].position', (data: typeof prototype) => { data.encounters[0]!.combatants[1]!.position = 0; }],
    ['abilities[0].effects[0].type', (data: typeof prototype) => { data.abilities[0]!.effects[0]!.type = 'execute-code'; }],
    ['abilities[0].effects[0].amount', (data: typeof prototype) => { data.abilities[0]!.effects[0]!.amount = 1.5; }],
    ['abilities[0].description', (data: typeof prototype) => { Reflect.set(data.abilities[0]!, 'description', '   '); }],
  ])('rejects invalid content at %s', (path, change) => {
    const data = structuredClone(prototype);
    change(data);
    expect(loadContent(JSON.stringify(data))).toMatchObject({
      ok: false, error: { code: 'invalid-content', path },
    });
  });

  it.each([
    ['null', '$'],
    ['[]', '$'],
    ['{}', 'schemaVersion'],
    [JSON.stringify({ ...prototype, schemaVersion: 3 }), 'schemaVersion'],
    [JSON.stringify({ ...prototype, typo: true }), 'typo'],
    [JSON.stringify({ ...prototype, actors: [] }), 'actors'],
  ])('rejects invalid shapes or versions at %s', (source, path) => {
    expect(loadContent(source)).toMatchObject({ ok: false, error: { code: 'invalid-content', path } });
  });

  it('rejects malformed JSON without throwing', () => {
    expect(loadContent('{')).toMatchObject({ ok: false, error: { code: 'invalid-json', path: '$' } });
  });

  it('accepts an optional ability description without changing the rest', () => {
    const data = structuredClone(prototype);
    Reflect.set(data.abilities[0]!, 'description', 'A measured swing.');
    const result = loadContent(JSON.stringify(data));
    if (!result.ok) throw new Error(result.error.message);
    expect(result.value.abilities[0]!.description).toBe('A measured swing.');
    expect(Object.isFrozen(result.value.abilities[0])).toBe(true);
    const plain = loadContent(JSON.stringify(prototype));
    if (!plain.ok) throw new Error(plain.error.message);
    expect(plain.value.abilities[0]!.description).toBeUndefined();
  });

  it('rejects an unknown encounter without changing content', () => {
    const content = loadFixture();
    const before = JSON.stringify(content);
    expect(createEncounter(content, 'missing')).toMatchObject({
      ok: false, error: { code: 'unknown-encounter', path: 'encounterId' },
    });
    expect(JSON.stringify(content)).toBe(before);
  });
});
