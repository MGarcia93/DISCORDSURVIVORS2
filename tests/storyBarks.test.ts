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

test('loads the authored alarm triggers', async () => {
  const triggers = await storyCampaignFixture.loadBattleTriggers!('c1.s2.step5');
  expect(triggers.some((trigger) => trigger.id.includes('horn'))).toBe(true);
});

test('fires the authored Solago block bark from a missed hit event', async () => {
  const triggers = await storyCampaignFixture.loadBattleTriggers!('c1.s1.step3');
  const block = triggers.find((trigger) => trigger.id === 'c1.s1.step3.trigger.solago-blocks');
  expect(block).toBeDefined();
  const miss: AttackResolution = { naturalRoll: 3, total: 5, hit: false, critical: false, damage: 0, random: random.value };
  const barks = createStoryBarks({
    triggers,
    context: () => ({ flags: {}, actors: {}, inventory: {}, history: [], results: {}, consumed: [],
      members: { 'member.solago': { present: true, combatActorId: 'ally-5', sheetAlive: true } } }),
    memberFor: (speakerId) => speakerId === 'member.solago' ? 'member-5'
      : speakerId === 'member.maxi' ? 'member-7' : undefined,
  });
  barks.begin({ encounterId: 'enc-1', activityInstanceId: 'act-1', streamId: 'stream-1' });
  const added = barks.accept({ id: 'fact-block', sequence: 1, streamId: 'stream-1', encounterId: 'enc-1',
    activityInstanceId: 'act-1', fact: { type: 'action.resolved', actorId: 'enemy-1',
      action: { kind: 'attack', abilityId: 'weapon-strike', targetId: 'ally-5', attacks: [miss] } } }, [
    { memberId: 'member-5', label: 'Solago 5', present: true, sheetAlive: true, combatActorId: 'ally-5', combatAlive: true },
    { memberId: 'member-7', label: '7R41D0R 7', present: true, sheetAlive: true, combatActorId: 'ally-7', combatAlive: true },
  ]);
  expect(added).toBeGreaterThan(0);
  expect(barks.next()?.text).toBe('¿Vieron? Ni me hizo daño.');
  barks.dispose();
});

test('fires the alarm bark and carries its flag from the engine deadline event', async () => {
  const triggers = await storyCampaignFixture.loadBattleTriggers!('c1.s2.step5');
  const sounds = triggers.find((trigger) => trigger.id === 'c1.s2.step5.trigger.horn-sounds');
  expect(sounds?.effects).toEqual({ cragmaw_alarma_activada: true });
  const applied: Record<string, unknown> = {};
  const barks = createStoryBarks({
    triggers,
    context: () => ({ flags: {}, actors: {}, inventory: {}, history: [], results: {}, consumed: [], members: {} }),
    memberFor: (speakerId) => speakerId.startsWith('member.') ? 'member-1' : undefined,
    onTrigger: (trigger) => Object.assign(applied, trigger.effects),
  });
  barks.begin({ encounterId: 'enc-1', activityInstanceId: 'act-1', streamId: 'stream-1' });
  const speakers = [{ memberId: 'member-1', label: 'Party 1', present: true,
    sheetAlive: true, combatActorId: 'ally-1', combatAlive: true }];
  const added = barks.accept({ id: 'fact-deadline', sequence: 1, streamId: 'stream-1', encounterId: 'enc-1',
    activityInstanceId: 'act-1', fact: { type: 'deadline.fired', eventId: 'cragmaw-alarm' } }, speakers);
  expect(added).toBeGreaterThan(0);
  const texts: string[] = [];
  for (let line = barks.next(); line; line = barks.next()) texts.push(line.text);
  expect(texts).toContain('Uh. ¿Escucharon eso?');
  expect(applied).toEqual({ cragmaw_alarma_activada: true });
  barks.dispose();
});
