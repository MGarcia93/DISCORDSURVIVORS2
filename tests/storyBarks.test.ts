import { expect, test } from 'vitest';
import { createRandomState } from '../src/combat/random.js';
import type { AttackResolution } from '../src/combat/resolveAttack.js';
import { storyCampaignFixture } from '../web/app/fixtures.js';
import { createStoryBarks } from '../web/app/storyBarks.js';

const random = createRandomState(3);
if (!random.ok) throw new Error(random.error.message);
const hit: AttackResolution = { naturalRoll: 15, total: 20, hit: true, critical: false, damage: 7, random: random.value };

test('fires the authored bow bark from a combat fact', async () => {
  const triggers = await storyCampaignFixture.loadBattleTriggers!('c1.s2.step2');
  const bow = triggers.find((trigger) => trigger.id === 'c1.s2.step2.trigger.negro-bow');
  expect(bow).toBeDefined();
  const barks = createStoryBarks({
    triggers,
    context: () => ({ flags: {}, actors: {}, inventory: {}, history: [], results: {}, consumed: [],
      members: { 'member.negro': { present: true, combatActorId: 'ally-2', sheetAlive: true } } }),
    memberFor: (speakerId) => speakerId === 'member.negro' ? 'member-2' : speakerId === 'member.jhony' ? 'member-4' : undefined,
  });
  barks.begin({ encounterId: 'enc-1', activityInstanceId: 'act-1', streamId: 'stream-1' });
  const added = barks.accept({ id: 'fact-1', sequence: 1, streamId: 'stream-1', encounterId: 'enc-1',
    activityInstanceId: 'act-1', fact: { type: 'action.resolved', actorId: 'ally-2',
      action: { kind: 'attack', abilityId: 'bow-shot', targetId: 'enemy-1', attacks: [hit] } } }, [
    { memberId: 'member-2', label: 'Broferatus 2', present: true, sheetAlive: true, combatActorId: 'ally-2', combatAlive: true },
    { memberId: 'member-4', label: 'Johnny 4', present: true, sheetAlive: true, combatActorId: 'ally-4', combatAlive: true },
  ]);
  expect(added).toBeGreaterThan(0);
  const line = barks.next();
  expect(line?.text).toBe('¡TOMÁ, PELOTUDO!');
  expect(line?.speaker.label).toBe('Negro');
  barks.dispose();
});

test('does not fire for another ability', async () => {
  const triggers = await storyCampaignFixture.loadBattleTriggers!('c1.s2.step2');
  const barks = createStoryBarks({
    triggers,
    context: () => ({ flags: {}, actors: {}, inventory: {}, history: [], results: {}, consumed: [],
      members: { 'member.negro': { present: true, combatActorId: 'ally-2', sheetAlive: true } } }),
    memberFor: () => 'member-2',
  });
  barks.begin({ encounterId: 'enc-1', activityInstanceId: 'act-1', streamId: 'stream-1' });
  barks.accept({ id: 'fact-2', sequence: 1, streamId: 'stream-1', encounterId: 'enc-1',
    activityInstanceId: 'act-1', fact: { type: 'action.resolved', actorId: 'ally-2',
      action: { kind: 'attack', abilityId: 'dagger-strike', targetId: 'enemy-1', attacks: [hit] } } }, [
    { memberId: 'member-2', label: 'Broferatus 2', present: true, sheetAlive: true, combatActorId: 'ally-2', combatAlive: true },
  ]);
  expect(barks.next()).toBeNull();
  barks.dispose();
});

test('fires an authored kill bark from actor.defeated and its source', async () => {
  const triggers = await storyCampaignFixture.loadBattleTriggers!('c1.s2.step2');
  const kill = triggers.find((trigger) => trigger.id === 'c1.s2.step2.trigger.jhony-downs-goblin');
  expect(kill).toBeDefined();
  const barks = createStoryBarks({
    triggers,
    context: () => ({ flags: {}, actors: {}, inventory: {}, history: [], results: {}, consumed: [],
      members: { 'member.jhony': { present: true, combatActorId: 'ally-4', sheetAlive: true } } }),
    memberFor: (speakerId) => speakerId === 'member.jhony' ? 'member-4'
      : speakerId === 'member.negro' ? 'member-2' : undefined,
  });
  barks.begin({ encounterId: 'enc-1', activityInstanceId: 'act-1', streamId: 'stream-1' });
  const added = barks.accept({ id: 'fact-kill', sequence: 1, streamId: 'stream-1', encounterId: 'enc-1',
    activityInstanceId: 'act-1', fact: { type: 'actor.defeated', actorId: 'enemy-1', status: 'dead',
      cause: 'action', sourceActorId: 'ally-4' } }, [
    { memberId: 'member-2', label: 'Broferatus 2', present: true, sheetAlive: true, combatActorId: 'ally-2', combatAlive: true },
    { memberId: 'member-4', label: 'Johnny 4', present: true, sheetAlive: true, combatActorId: 'ally-4', combatAlive: true },
  ]);
  expect(added).toBeGreaterThan(0);
  expect(barks.next()?.text).toBe('Listo. ¿Qué tiene encima?');
  barks.dispose();
});

test('does not load a trigger whose condition is still unauthored', async () => {
  const triggers = await storyCampaignFixture.loadBattleTriggers!('c1.s2.step5');
  expect(triggers.some((trigger) => trigger.id.includes('horn'))).toBe(false);
});
