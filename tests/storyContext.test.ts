import { expect, test } from 'vitest';
import { buildStoryContext } from '../web/app/storyContext.js';

const base = { flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [] };
const party = [
  { actorInstanceId: 'ally-1', actorDefinitionId: 'papafrita', sheetId: 'sheet-1', memberId: 'member-1' },
  { actorInstanceId: 'ally-2', actorDefinitionId: 'johnny', sheetId: 'sheet-2', memberId: 'member-2' },
];
const resources = [
  { sheetId: 'sheet-1', memberId: 'member-1', actorDefinitionId: 'papafrita', hp: 10, maxHp: 32, status: 'alive' as const, uses: [] },
  { sheetId: 'sheet-2', memberId: 'member-2', actorDefinitionId: 'johnny', hp: 0, maxHp: 26, status: 'dead' as const, uses: [] },
];
const reserves = [
  { actorDefinitionId: 'warrior', hp: 28, maxHp: 28, status: 'alive' as const, uses: [] },
];

test('builds narrative members and actors from the saved run state', () => {
  const context = buildStoryContext({ base, view: { flags: { alarm: true },
    resolutions: [{ stepId: 'c1.s1.step1', method: 'completed' }] }, party, resources, reserves,
  consumed: ['scene.a'] });
  expect(context.flags).toEqual({ alarm: true });
  expect(context.results).toEqual({ 'c1.s1.step1': 'completed' });
  expect(context.consumed).toEqual(['scene.a']);
  expect(context.members['member.papafrita']).toMatchObject({ present: true, sheetAlive: true, sheetId: 'sheet-1', combatActorId: 'ally-1' });
  expect(context.members['member.johnny']).toMatchObject({ present: true, sheetAlive: false });
  expect(context.members['member.jhony']).toEqual(context.members['member.johnny']);
  expect(context.members['member.warrior']).toMatchObject({ present: true, sheetAlive: true });
  expect(context.members['member.warrior']?.combatActorId).toBeUndefined();
  expect(context.actors['papafrita']).toMatchObject({ status: 'alive', hp: 10, maxHp: 32, active: true });
  expect(context.actors['johnny']).toMatchObject({ status: 'dead', hp: 0, active: false });
});

test('derives story inventory from persisted flags without mutating the base bags', () => {
  const context = buildStoryContext({ base: { ...base, inventory: { party: { gold: 5, items: { coin: 2 } } } },
    view: { flags: { 'inventory.party.items.llave_redbrands': 1, 'inventory.party.gold': 10, idle: true },
      resolutions: [] }, party, resources, reserves, consumed: [] });
  expect(context.inventory).toEqual({
    party: { gold: 15, items: { coin: 2, llave_redbrands: 1 } },
  });
  const plain = buildStoryContext({ base, view: { flags: {}, resolutions: [] }, party, resources, reserves, consumed: [] });
  expect(plain.inventory).toEqual({});
});
