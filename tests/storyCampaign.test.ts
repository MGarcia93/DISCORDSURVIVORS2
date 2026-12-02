import { expect, test } from 'vitest';
import { deriveStageDefinition, deriveStageSteps } from '../src/integration/storyCampaign.js';
import { validateCampaignDefinition } from '../src/campaign/campaignDefinition.js';
import { createStoryCatalog } from '../src/story/storyCatalog.js';
import type { StoryDocument } from '../src/story/storyDocument.js';

const stepDocument = (id: string, activityCue?: StoryDocument['cues'][number]): StoryDocument => ({
  schemaVersion: 1, id, kind: 'step', title: id,
  source: { path: `${id}.md`, sha256: 'sha', lineCount: 1 },
  blocks: [], cues: activityCue ? [activityCue] : [], issues: [],
});
const activity = (activityType: 'combat' | 'boss' | 'rest' | 'exploration',
  binding: { status: 'pending'; issueId: string } | { status: 'specified'; key: string }) =>
  ({ id: `activity.${activityType}`, type: 'activity' as const, activityType, binding, sourceBlocks: [] });

test('derives one routed step per authored document, in authored order', () => {
  const documents = [stepDocument('s.one'), stepDocument('s.two', activity('combat',
    { status: 'specified', key: 'goblins' })), stepDocument('s.three')];
  const derived = deriveStageSteps(documents, { nextStageStepId: 'next.stage' });
  expect(derived).toHaveLength(3);
  expect(derived[0]).toMatchObject({ id: 's.one', type: 'event', routes: [{ target: { kind: 'step', id: 's.two' } }] });
  expect(derived[1]).toMatchObject({ id: 's.two', type: 'combat', encounterId: 'goblins',
    routes: [{ target: { kind: 'step', id: 's.three' } }] });
  expect(derived[2]).toMatchObject({ routes: [{ target: { kind: 'step', id: 'next.stage' } }] });
});

test('takes the activity type from the document and the content key from the step id', () => {
  const documents = [
    stepDocument('s.boss', activity('boss', { status: 'pending', issueId: 's.i.boss' })),
    stepDocument('s.rest', activity('rest', { status: 'pending', issueId: 's.i.rest' })),
    stepDocument('s.talk', activity('exploration', { status: 'specified', key: 'scene.talk' })),
  ];
  expect(deriveStageSteps(documents)).toMatchObject([
    { id: 's.boss', type: 'boss', encounterId: 's.boss' },
    { id: 's.rest', type: 'rest', restId: 's.rest' },
    { id: 's.talk', type: 'event', eventId: 's.talk.event' },
  ]);
});

test('derives the real c1.s1 stage from its authored documents', async () => {
  const catalog = createStoryCatalog({
    'c1.s1.step1': () => import('../src/story/chapters/c1/s1-step1.js'),
    'c1.s1.step2': () => import('../src/story/chapters/c1/s1-step2.js'),
    'c1.s1.step3': () => import('../src/story/chapters/c1/s1-step3.js'),
    'c1.s1.step4': () => import('../src/story/chapters/c1/s1-step4.js'),
    'c1.s1.step5': () => import('../src/story/chapters/c1/s1-step5.js'),
    'c1.s1.step6': () => import('../src/story/chapters/c1/s1-step6.js'),
  });
  const ids = catalog.ids;
  const documents = await Promise.all(ids.map((id) => catalog.load(id)));
  const derived = deriveStageSteps(documents);
  expect(derived.map((step) => step.id)).toEqual(ids);
  expect(derived.map((step) => step.type)).toEqual(['event', 'combat', 'combat', 'combat', 'event', 'rest']);
  expect(derived[1]).toMatchObject({ type: 'combat', encounterId: 'c1-s1-ambush' });
  expect(derived[5]).toMatchObject({ type: 'rest', restId: 'c1.s1.step6.activity.rest' });
});

test('derives a validated one-stage definition and its capability registries', async () => {
  const catalog = createStoryCatalog({
    'c1.s1.step1': () => import('../src/story/chapters/c1/s1-step1.js'),
    'c1.s1.step2': () => import('../src/story/chapters/c1/s1-step2.js'),
    'c1.s1.step3': () => import('../src/story/chapters/c1/s1-step3.js'),
    'c1.s1.step4': () => import('../src/story/chapters/c1/s1-step4.js'),
    'c1.s1.step5': () => import('../src/story/chapters/c1/s1-step5.js'),
    'c1.s1.step6': () => import('../src/story/chapters/c1/s1-step6.js'),
  });
  const documents = await Promise.all(catalog.ids.map((id) => catalog.load(id)));
  const { definition, references } = deriveStageDefinition({ stageId: 'c1.s1', stageTitle: 'La emboscada',
    chapterId: 'c1', chapterTitle: 'Goblin Arrows', contentRevision: 'story-1', documents });
  expect(definition.entryStepId).toBe('c1.s1.step1');
  expect(definition.chapters[0]!.stages[0]!.steps.map((step) => step.type))
    .toEqual(['event', 'combat', 'combat', 'combat', 'event', 'rest']);
  expect(definition.chapters[0]!.stages[0]!.steps.at(-1)!.routes[0]!.target).toEqual({ kind: 'end' });
  expect([...references.encounters]).toEqual(['c1-s1-ambush', 'c1-s1-patrol', 'c1-s1-reinforcements']);
  expect([...references.events]).toEqual(['c1.s1.step1.event', 'c1.s1.step5.event']);
  expect([...references.rests]).toEqual(['c1.s1.step6.activity.rest']);
  expect(validateCampaignDefinition(definition, references).ok).toBe(true);
});
