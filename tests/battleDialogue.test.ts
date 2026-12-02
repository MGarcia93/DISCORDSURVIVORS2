import { expect, test } from 'vitest';
import { createBattleDialogue } from '../src/narrative/battleDialogue.js';
import type { BattleDialogueRule, BattleDialogueSpeaker } from '../src/narrative/battleDialogue.js';

const scope = { encounterId: 'encounter', activityInstanceId: 'activity', streamId: 'stream' };
const speakers: readonly BattleDialogueSpeaker[] = [{ memberId: 'member', label: 'Companion', present: true,
  sheetAlive: true, combatActorId: 'ally', combatAlive: true }];
const rule: BattleDialogueRule = { id: 'hit', text: 'A clean hit.', kind: 'comment', maxPerEncounter: 2,
  speaker: { memberId: 'member', policy: 'combatant' },
  trigger: { type: 'action.resolved', actorId: 'ally', targetId: 'enemy', abilityId: 'strike', actionKind: 'attack' } };
const event = (sequence = 1) => ({ ...scope, id: `fact-${sequence}`, sequence,
  fact: { type: 'action.resolved' as const, actorId: 'ally',
    action: { kind: 'attack' as const, abilityId: 'strike', targetId: 'enemy', attacks: [] } } });

test('matches committed action/actor/target/ability exactly, with immutable labels/text', () => {
  const consumer = createBattleDialogue([rule]);
  consumer.begin(scope);
  const wrong = event();
  expect(consumer.accept({ ...wrong, fact: { ...wrong.fact, action: { ...wrong.fact.action, targetId: 'other' } } }, speakers)).toBe(0);
  expect(consumer.accept(event(2), speakers)).toBe(1);
  expect(consumer.next()).toMatchObject({ ruleId: 'hit', text: 'A clean hit.', speaker: { memberId: 'member', label: 'Companion' } });
  expect(consumer.next()).toBeNull();
});

test('deduplicates sequence and scopes, bounds queue/repetition, buffers before mount and clears on encounter end', () => {
  const consumer = createBattleDialogue([rule], { maxQueued: 1 });
  consumer.begin(scope);
  expect(consumer.accept(event(), speakers)).toBe(1);
  expect(consumer.accept(event(), speakers)).toBe(0);
  expect(consumer.accept({ ...event(2), encounterId: 'old' }, speakers)).toBe(0);
  expect(consumer.accept(event(2), speakers)).toBe(0);
  expect(consumer.pendingCount()).toBe(1);
  consumer.pause();
  expect(consumer.next()).toBeNull();
  consumer.resume();
  expect(consumer.next()).not.toBeNull();
  expect(consumer.accept(event(3), speakers)).toBe(1);
  consumer.next();
  expect(consumer.accept(event(4), speakers)).toBe(0);
  consumer.end();
  expect(consumer.pendingCount()).toBe(0);
  consumer.begin({ ...scope, encounterId: 'next' });
  expect(consumer.accept({ ...event(), encounterId: 'next' }, speakers)).toBe(1);
  consumer.dispose(); consumer.dispose();
  expect(consumer.next()).toBeNull();
  expect(consumer.accept(event(5), speakers)).toBe(0);
});

test('combat speech excludes dead/downed sheets while explicit present participants can speak', () => {
  const participant: BattleDialogueRule = { ...rule, id: 'participant', speaker: { memberId: 'member', policy: 'participant' } };
  const consumer = createBattleDialogue([rule, participant]);
  consumer.begin(scope);
  expect(consumer.accept(event(), [{ ...speakers[0]!, sheetAlive: false, combatAlive: false }])).toBe(1);
  expect(consumer.next()?.ruleId).toBe('participant');
  expect(consumer.accept(event(2), [{ ...speakers[0]!, present: false }])).toBe(0);
  expect(consumer.accept(event(3), [])).toBe(0);
});

test('a queued combat line becomes ineligible if its speaker falls before display', () => {
  const consumer = createBattleDialogue([rule]);
  consumer.begin(scope);
  consumer.accept(event(), speakers);
  consumer.accept({ ...event(2), fact: { type: 'turn.started', actorId: 'enemy' } },
    [{ ...speakers[0]!, combatAlive: false }]);
  expect(consumer.next()).toBeNull();
});

test('warning facts include automatic damage; unknown events/config and stale bindings do not leak messages', () => {
  const warning: BattleDialogueRule = { ...rule, id: 'warning', kind: 'warning', trigger: { type: 'damage.applied', actorId: 'ally', minAmount: 2 } };
  const consumer = createBattleDialogue([warning]);
  consumer.begin(scope);
  expect(consumer.accept({ ...event(), fact: { type: 'damage.applied', actorId: 'ally', amount: 2, cause: 'turn-start' } }, speakers)).toBe(1);
  expect(consumer.next()?.kind).toBe('warning');
  expect(consumer.accept({ ...event(2), fact: { type: 'unknown' } } as never, speakers)).toBe(0);
  expect(() => createBattleDialogue([{ ...rule, maxPerEncounter: 0 }])).toThrow();
  expect(() => createBattleDialogue([rule, rule])).toThrow();
  expect(() => createBattleDialogue([rule], { maxQueued: 0 })).toThrow();
});

test('caller mutations cannot rewrite buffered messages; invalid limits and scopes reject explicitly', () => {
  const input = [{ ...rule, speaker: { ...rule.speaker } }];
  const people = [{ ...speakers[0]! }];
  const consumer = createBattleDialogue(input);
  consumer.begin(scope);
  consumer.accept(event(), people);
  input[0]!.text = 'Rewritten'; people[0]!.label = 'Rewritten';
  expect(consumer.next()).toMatchObject({ text: 'A clean hit.', speaker: { label: 'Companion' } });
  expect(Object.isFrozen(input[0])).toBe(false);
  for (const maxQueued of [0, -1, 33, 1.5, NaN]) expect(() => createBattleDialogue([rule], { maxQueued })).toThrow('Invalid battle dialogue configuration');
  expect(() => consumer.begin({ ...scope, streamId: '' })).toThrow('Invalid battle dialogue scope');
});

test('a currently displayed combatant expires while paused but an explicit dead-sheet participant remains eligible', () => {
  const participant: BattleDialogueRule = { ...rule, id: 'participant', speaker: { memberId: 'member', policy: 'participant' } };
  const consumer = createBattleDialogue([rule, participant]);
  consumer.begin(scope);
  consumer.accept(event(), speakers);
  const shown = consumer.next()!;
  consumer.pause();
  consumer.accept({ ...event(2), fact: { type: 'turn.ended', actorId: 'ally', skipped: false } },
    [{ ...speakers[0]!, sheetAlive: false, combatAlive: false }]);
  expect(consumer.canDisplay(shown)).toBe(false);
  expect(consumer.next()).toBeNull();
  consumer.resume();
  expect(consumer.next()?.ruleId).toBe('participant');
});

test('filters encounter completion by outcome so a listener can react to an escape alone', () => {
  const escaped: BattleDialogueRule = { id: 'escaped', text: 'He got away.', kind: 'comment', maxPerEncounter: 1,
    speaker: { memberId: 'member', policy: 'combatant' }, trigger: { type: 'encounter.completed', outcome: 'escaped' } };
  const consumer = createBattleDialogue([escaped]);
  consumer.begin(scope);
  expect(consumer.accept({ ...scope, id: 'victory', sequence: 1,
    fact: { type: 'encounter.completed', outcome: 'victory' } }, speakers)).toBe(0);
  expect(consumer.accept({ ...scope, id: 'escape', sequence: 2,
    fact: { type: 'encounter.completed', outcome: 'escaped' } }, speakers)).toBe(1);
  expect(consumer.next()).toMatchObject({ ruleId: 'escaped', text: 'He got away.' });
});
