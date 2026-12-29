import { expect, test } from 'vitest';
import { resolveSprite, spriteSheetIds } from '../web/tactical/spriteRegistry.js';
import { loadContent } from '../src/content/loadContent.js';

test('discovers every datasheet folder and resolves by id', () => {
  expect(spriteSheetIds).toEqual(expect.arrayContaining(['negro', 'jhony', 'papasito', 'papafrita', 'enemies/guerrero']));
  const sheet = resolveSprite('enemies/guerrero');
  expect(sheet?.map.animations.idle).toBeDefined();
  expect(sheet?.image).toContain('sheet.png');
  expect(resolveSprite('missing/sheet')).toBeNull();
});

test('johnny, maxi, papasito, warrior and solago ship the added ranged and cast rows on both views', () => {
  for (const id of ['johnny', 'maxi', 'papasito', 'warrior', 'solago']) {
    const sheet = resolveSprite(id);
    expect(sheet, id).not.toBeNull();
    expect(sheet?.map.rows, `${id} front rows`).toBe(8);
    expect(sheet?.map.animations.ranged?.indices, `${id} front ranged`).toEqual([48, 49, 50, 51, 52, 53, 54, 55]);
    expect(sheet?.map.animations.cast?.indices, `${id} front cast`).toEqual([56, 57, 58, 59, 60, 61, 62, 63]);
    expect(sheet?.back?.map.rows, `${id} back rows`).toBe(8);
    expect(sheet?.back?.map.animations.ranged?.indices, `${id} back ranged`).toHaveLength(8);
    expect(sheet?.back?.map.animations.cast?.indices, `${id} back cast`).toHaveLength(8);
  }
});

test('every hero datasheet resolves its rear view, while enemies keep the front view', () => {
  for (const id of ['negro', 'papasito', 'papafrita', 'maxi', 'johnny', 'solago', 'warrior']) {
    const sheet = resolveSprite(id);
    expect(sheet, id).not.toBeNull();
    expect(sheet?.back?.image, `${id} back image`).toContain('back-sheet.png');
    expect(sheet?.back?.map.animations.walk?.indices, `${id} back walk`).toHaveLength(8);
  }
  expect(resolveSprite('enemies/guerrero')?.back).toBeUndefined();
});

test('content accepts a sprite reference on actors and abilities and rejects bad shapes', () => {
  const base = {
    schemaVersion: 2,
    abilities: [{ id: 'strike', name: 'Strike', effects: [{ type: 'damage', amount: 1 }],
      sprite: { sheet: 'enemies/guerrero', states: ['windup', 'impact'] },
      tactical: { range: 1, maxElevationDelta: 1, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] } }],
    actors: [{ id: 'goblin', name: 'Goblin', maxHp: 10, speed: 8, attackBonus: 2, defense: 11,
      abilityIds: ['strike'], movement: { allowance: 3, maxStep: 1 }, sprite: { sheet: 'enemies/guerrero' } }],
    encounters: [{ id: 'fight', combatants: [
      { id: 'goblin-1', actorId: 'goblin', side: 'enemy', position: 0, cell: { x: 1, y: 1 }, elevation: 0 },
      { id: 'hero-1', actorId: 'goblin', side: 'ally', position: 0, cell: { x: 2, y: 2 }, elevation: 0 },
    ] }],
  };
  expect(loadContent(JSON.stringify(base))).toMatchObject({ ok: true });
  const cast = JSON.parse(JSON.stringify(base));
  cast.abilities[0].strikeAnimation = 'cast';
  expect(loadContent(JSON.stringify(cast))).toMatchObject({ ok: true });
  const badAnimation = JSON.parse(JSON.stringify(base));
  badAnimation.abilities[0].strikeAnimation = 'spin';
  expect(loadContent(JSON.stringify(badAnimation))).toMatchObject({
    ok: false, error: { path: expect.stringContaining('strikeAnimation') },
  });
  const unknown = JSON.parse(JSON.stringify(base));
  unknown.actors[0].sprite.extra = true;
  expect(loadContent(JSON.stringify(unknown))).toMatchObject({ ok: false, error: { path: expect.stringContaining('sprite') } });
  const empty = JSON.parse(JSON.stringify(base));
  empty.abilities[0].sprite.sheet = '';
  expect(loadContent(JSON.stringify(empty))).toMatchObject({ ok: false, error: { path: expect.stringContaining('sprite.sheet') } });
});
