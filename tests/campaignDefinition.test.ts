import { expect, test } from 'vitest';
import { validateCampaignDefinition } from '../src/campaign/campaignDefinition.js';
import type { CampaignDefinition, CampaignReferences } from '../src/campaign/campaignDefinition.js';

const references: CampaignReferences = {
  encounters: new Set(['arena']), events: new Set(['intro']), rests: new Set(['camp']),
  specials: new Set(['preparation']), scenes: new Set(['greeting']),
};

function fixture(prefix = 'demo'): CampaignDefinition {
  return {
    schemaVersion: 1, id: prefix, contentRevision: 'draft-1', entryStepId: `${prefix}.intro`,
    chapters: [{ id: `${prefix}.chapter`, title: 'Development chapter', stages: [{
      id: `${prefix}.stage`, title: 'Development stage', steps: [
        { id: `${prefix}.intro`, type: 'event', eventId: 'intro', beforeSceneId: 'greeting',
          routes: [{ id: `${prefix}.start`, target: { kind: 'step', id: `${prefix}.battle` } }] },
        { id: `${prefix}.battle`, type: 'combat', encounterId: 'arena',
          routes: [{ id: `${prefix}.finish`, target: { kind: 'end' } }] },
      ],
    }] }],
  };
}

function changeFirst(patch: Record<string, unknown>): unknown {
  const input = fixture();
  const chapter = input.chapters[0]!;
  const stage = chapter.stages[0]!;
  return { ...input, chapters: [{ ...chapter, stages: [{ ...stage,
    steps: [{ ...stage.steps[0], ...patch }, stage.steps[1]],
  }] }] };
}

function changeBattle(patch: Record<string, unknown>): unknown {
  const input = fixture();
  const chapter = input.chapters[0]!;
  const stage = chapter.stages[0]!;
  return { ...input, chapters: [{ ...chapter, stages: [{ ...stage,
    steps: [stage.steps[0], { ...stage.steps[1], ...patch }],
  }] }] };
}

test('validates two replaceable linear fixtures without loading real story', () => {
  for (const prefix of ['demo', 'alternative']) {
    const input = fixture(prefix);
    const before = JSON.stringify(input);
    const result = validateCampaignDefinition(input, references);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.value).toEqual(input);
    expect(result.value).not.toBe(input);
    expect(Object.isFrozen(result.value.chapters[0]!.stages[0]!.steps)).toBe(true);
    expect(JSON.stringify(input)).toBe(before);
  }
});

test('accepts bounded conditional routes with one last unconditional fallback without running callbacks', () => {
  let calls = 0;
  const when = () => { calls++; return true; };
  const input = changeFirst({ routes: [
    { id: 'demo.optional', when, target: { kind: 'end' } },
    { id: 'demo.default', target: { kind: 'step', id: 'demo.battle' } },
  ] });
  expect(validateCampaignDefinition(input, references).ok).toBe(true);
  expect(calls).toBe(0);
});

test.each([
  ['empty routes', { routes: [] }],
  ['missing fallback', { routes: [{ id: 'demo.route', when: () => false, target: { kind: 'end' } }] }],
  ['multiple fallbacks', { routes: [
    { id: 'demo.a', target: { kind: 'end' } }, { id: 'demo.b', target: { kind: 'end' } },
  ] }],
  ['non-final fallback', { routes: [
    { id: 'demo.a', target: { kind: 'end' } },
    { id: 'demo.b', when: () => true, target: { kind: 'end' } },
  ] }],
  ['invalid condition', { routes: [{ id: 'demo.route', when: 'flag', target: { kind: 'end' } }] }],
  ['absent target', { routes: [{ id: 'demo.route', target: { kind: 'step', id: 'missing' } }] }],
  ['cyclic route', { routes: [{ id: 'demo.route', target: { kind: 'step', id: 'demo.intro' } }] }],
  ['duplicate route ID', { routes: [{ id: 'demo.finish', target: { kind: 'end' } }] }],
  ['duplicate step ID', { id: 'demo.battle' }],
  ['missing event', { eventId: 'missing' }],
  ['missing scene', { afterSceneId: 'missing' }],
  ['unsupported activity', { type: 'unknown' }],
  ['unknown field', { completion: true }],
] satisfies [string, Record<string, unknown>][])('rejects %s without changing input', (_name, patch) => {
  const input = changeFirst(patch);
  const before = JSON.stringify(input);
  const result = validateCampaignDefinition(input, references);
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error('Expected rejection');
  expect(result.error.code).toBe('invalid-campaign');
  expect(result.error.path.startsWith('$')).toBe(true);
  expect(JSON.stringify(input)).toBe(before);
});

test.each(['combat', 'boss', 'rest', 'special'] as const)('checks %s references', (type) => {
  const base = fixture().chapters[0]!.stages[0]!.steps[0]!;
  const { eventId: _eventId, ...common } = base as typeof base & { eventId: string };
  const field = type === 'rest' ? 'restId' : type === 'special' ? 'activityId' : 'encounterId';
  const validId = type === 'rest' ? 'camp' : type === 'special' ? 'preparation' : 'arena';
  const input = fixture();
  const stage = input.chapters[0]!.stages[0]!;
  const withReference = (id: string) => ({ ...input, chapters: [{ ...input.chapters[0],
    stages: [{ ...stage, steps: [{ ...common, type, [field]: id }, stage.steps[1]] }],
  }] });
  expect(validateCampaignDefinition(withReference(validId), references).ok).toBe(true);
  expect(validateCampaignDefinition(withReference('missing'), references).ok).toBe(false);
});

test.each([
  null, [], {}, { ...fixture(), schemaVersion: 2 }, { ...fixture(), entryStepId: 'missing' },
  { ...fixture(), chapters: [] }, { ...fixture(), extra: true },
  { ...fixture(), chapters: [fixture().chapters[0], fixture().chapters[0]] },
])('rejects malformed or duplicate campaign hierarchy %#', (input) => {
  expect(validateCampaignDefinition(input, references).ok).toBe(false);
});

test('chapter, stage and step counts are data, and cross-stage routes are supported', () => {
  const input = fixture();
  const chapter = input.chapters[0]!;
  const stage = chapter.stages[0]!;
  const result = validateCampaignDefinition({ ...input, chapters: [{ ...chapter, stages: [
    { ...stage, steps: [stage.steps[0]] },
    { id: 'demo.next-stage', title: 'Second stage', steps: [stage.steps[1]] },
  ] }] }, references);
  expect(result.ok).toBe(true);
});

test('accepts battle encounter rules without running their conditions', () => {
  let calls = 0;
  const when = () => { calls++; return true; };
  const input = changeBattle({ encounterRules: [
    { id: 'demo.limit', when, setup: { deadline: { afterTurns: 4, onExpire: { escape: 'glasstaff' } } } },
    { id: 'demo.timeout', setup: { deadline: { afterTurns: 10, onExpire: 'defeat' } } },
    { id: 'demo.none', setup: { deadline: null } },
  ] });
  const result = validateCampaignDefinition(input, references);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  expect(calls).toBe(0);
  const battle = result.value.chapters[0]!.stages[0]!.steps[1]!;
  expect(battle.type).toBe('combat');
  if (battle.type === 'combat' || battle.type === 'boss') {
    expect(Object.isFrozen(battle.encounterRules)).toBe(true);
    expect(battle.encounterRules?.[0]?.setup).toEqual({ deadline: { afterTurns: 4, onExpire: { escape: 'glasstaff' } } });
  }
});

test.each([
  ['event step', () => changeFirst({ encounterRules: [{ id: 'demo.block', setup: { deadlineBlocked: true } }] })],
  ['empty rules', () => changeBattle({ encounterRules: [] })],
  ['duplicate rule ID', () => changeBattle({ encounterRules: [
    { id: 'demo.block', setup: { deadlineBlocked: true } }, { id: 'demo.block', setup: { deadlineBlocked: false } }] })],
  ['missing setup', () => changeBattle({ encounterRules: [{ id: 'demo.block' }] })],
  ['empty setup', () => changeBattle({ encounterRules: [{ id: 'demo.block', setup: {} }] })],
  ['unknown setup field', () => changeBattle({ encounterRules: [{ id: 'demo.block', setup: { allies: true } }] })],
  ['non-boolean setup value', () => changeBattle({ encounterRules: [{ id: 'demo.block', setup: { deadlineBlocked: 'yes' } }] })],
  ['zero turns', () => changeBattle({ encounterRules: [{ id: 'demo.limit', setup: { deadline: { afterTurns: 0, onExpire: 'defeat' } } }] })],
  ['fractional turns', () => changeBattle({ encounterRules: [{ id: 'demo.limit', setup: { deadline: { afterTurns: 1.5, onExpire: 'defeat' } } }] })],
  ['unknown expiry', () => changeBattle({ encounterRules: [{ id: 'demo.limit', setup: { deadline: { afterTurns: 3, onExpire: 'timeout' } } }] })],
  ['empty escape combatant', () => changeBattle({ encounterRules: [{ id: 'demo.limit', setup: { deadline: { afterTurns: 3, onExpire: { escape: '' } } } }] })],
  ['unknown deadline field', () => changeBattle({ encounterRules: [{ id: 'demo.limit', setup: { deadline: { afterTurns: 3, onExpire: 'defeat', extra: true } } }] })],
  ['async condition', () => changeBattle({ encounterRules: [
    { id: 'demo.block', when: async () => true, setup: { deadlineBlocked: true } }] })],
] satisfies [string, () => unknown][])('rejects battle encounter rules: %s', (_name, build) => {
  const input = build();
  const before = JSON.stringify(input);
  const result = validateCampaignDefinition(input, references);
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error('Expected rejection');
  expect(result.error.code).toBe('invalid-campaign');
  expect(result.error.path).toContain('encounterRules');
  expect(JSON.stringify(input)).toBe(before);
});
